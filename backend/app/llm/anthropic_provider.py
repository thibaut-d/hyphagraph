"""
Anthropic provider implementation (Claude).

Uses the official Anthropic SDK through the Messages API. Requests are streamed
(protection against HTTP timeouts on long extractions) and the final message is
read with ``get_final_message()``.
"""
import json
import logging
import re

import anthropic

from app.config import settings
from app.llm.base import LLMError, LLMProvider, LLMProviderUnavailableError, LLMResponse
from app.schemas.common_types import JsonObject, JsonValue

logger = logging.getLogger(__name__)

# Server-side refusal fallback: if a safety classifier declines a request (pharmacology
# and biology abstracts can trip it), the API re-runs it on Anthropic's recommended
# fallback model inside the same call. Supported on these model families only.
_FALLBACK_BETA = "server-side-fallback-2026-07-01"
_FALLBACK_MODEL_PREFIXES = ("claude-opus-5", "claude-sonnet-5-5", "claude-fable-5")

# Adaptive thinking shares max_tokens with the visible answer: never go below this.
_MIN_MAX_TOKENS = 32000

_JSON_FENCE_RE = re.compile(r"```(?:json)?\s*\n?(.*?)\n?```", re.DOTALL | re.IGNORECASE)

_JSON_INSTRUCTION = (
    "Respond with a single valid JSON object and nothing else: no prose before or "
    "after it, no markdown code fences."
)


def _extract_json_text(text: str) -> str:
    """Return the JSON object text from a model answer (fences or stray prose removed)."""
    fenced = _JSON_FENCE_RE.search(text)
    if fenced:
        text = fenced.group(1)
    text = text.strip()
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end > start:
        return text[start : end + 1]
    return text


class AnthropicProvider(LLMProvider):
    """Claude provider. ``temperature`` is accepted for interface compatibility but not
    sent: current Claude models reject sampling parameters (depth is set by ``effort``)."""

    provider_name = "anthropic"

    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
        effort: str | None = None,
    ):
        self.api_key = api_key or settings.ANTHROPIC_API_KEY
        self.model = model or settings.ANTHROPIC_MODEL
        self.effort = effort or settings.ANTHROPIC_EFFORT
        self.client = anthropic.AsyncAnthropic(api_key=self.api_key) if self.api_key else None
        if not self.client:
            logger.warning("Anthropic API key not configured")

    def is_available(self) -> bool:
        return self.client is not None

    def get_model_name(self) -> str:
        return self.model

    def _supports_fallbacks(self) -> bool:
        return self.model.startswith(_FALLBACK_MODEL_PREFIXES)

    async def generate(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float | None = None,
        max_tokens: int = 2000,
        **kwargs: JsonValue,
    ) -> LLMResponse:
        if not self.is_available():
            raise LLMProviderUnavailableError("Anthropic provider not available - API key not configured")

        request: dict = {
            "model": self.model,
            "max_tokens": max(max_tokens, _MIN_MAX_TOKENS),
            "messages": [{"role": "user", "content": prompt}],
            "output_config": {"effort": self.effort},
        }
        if system_prompt:
            # The system prompt (extraction rules, relation types…) is identical across
            # calls: cache it so repeated extractions read it at a fraction of the price.
            request["system"] = [
                {"type": "text", "text": system_prompt, "cache_control": {"type": "ephemeral"}}
            ]
        if self._supports_fallbacks():
            request["betas"] = [_FALLBACK_BETA]
            request["fallbacks"] = "default"

        try:
            logger.info("Calling Anthropic API with model=%s, effort=%s", self.model, self.effort)
            async with self.client.beta.messages.stream(**request) as stream:
                message = await stream.get_final_message()
        except (anthropic.AuthenticationError, anthropic.PermissionDeniedError) as e:
            # Invalid, revoked or expired key: let a fallback provider take over.
            logger.error("Anthropic credentials rejected (%s)", type(e).__name__)
            raise LLMProviderUnavailableError("Anthropic credentials rejected", permanent=True) from e
        except anthropic.BadRequestError as e:
            if "credit balance" in str(e).lower():
                logger.error("Anthropic credit balance exhausted")
                raise LLMProviderUnavailableError("Anthropic credits exhausted", permanent=True) from e
            logger.exception("Anthropic rejected the request")
            raise LLMError("Anthropic API call failed") from e
        except (anthropic.RateLimitError, anthropic.InternalServerError, anthropic.APIConnectionError) as e:
            # Already retried by the SDK; a fallback provider may still answer.
            logger.warning("Anthropic temporarily unavailable (%s)", type(e).__name__)
            raise LLMProviderUnavailableError("Anthropic temporarily unavailable") from e
        except anthropic.APIStatusError as e:
            logger.exception("Anthropic API error")
            raise LLMError("Anthropic API call failed") from e

        if message.stop_reason == "refusal":
            category = getattr(message.stop_details, "category", None) if message.stop_details else None
            logger.warning("Claude declined the request (category=%s)", category)
            raise LLMError("The model declined to process this text", finish_reason="content_filter")

        content = "".join(block.text for block in message.content if block.type == "text")
        finish_reason = "length" if message.stop_reason == "max_tokens" else "stop"
        usage = message.usage
        prompt_tokens = (
            usage.input_tokens
            + (usage.cache_read_input_tokens or 0)
            + (usage.cache_creation_input_tokens or 0)
        )
        logger.info(
            "Anthropic response: %d input (%d from cache), %d output tokens",
            prompt_tokens,
            usage.cache_read_input_tokens or 0,
            usage.output_tokens,
        )
        return LLMResponse(
            content=content,
            model=message.model,
            usage={
                "prompt_tokens": prompt_tokens,
                "completion_tokens": usage.output_tokens,
                "total_tokens": prompt_tokens + usage.output_tokens,
            },
            metadata={"finish_reason": finish_reason, "id": message.id, "stop_reason": message.stop_reason},
        )

    async def generate_json(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float | None = None,
        max_tokens: int = 2000,
        **kwargs: JsonValue,
    ) -> JsonObject:
        system_prompt = f"{system_prompt}\n\n{_JSON_INSTRUCTION}" if system_prompt else _JSON_INSTRUCTION
        response = await self.generate(
            prompt=prompt,
            system_prompt=system_prompt,
            temperature=temperature,
            max_tokens=max_tokens,
            **kwargs,
        )
        finish_reason = (response.metadata or {}).get("finish_reason", "unknown")
        content = _extract_json_text(response.content)
        try:
            result = json.loads(content)
        except json.JSONDecodeError as e:
            logger.error(
                "Failed to parse JSON from Claude — finish_reason=%s, content=%r",
                finish_reason,
                content[:1000],
            )
            if finish_reason == "length":
                raise LLMError(
                    "LLM response was truncated before JSON was complete — increase max_tokens",
                    finish_reason=finish_reason,
                ) from e
            raise LLMError("LLM response could not be parsed as JSON", finish_reason=finish_reason) from e
        if not isinstance(result, dict):
            raise LLMError("Invalid JSON in response: expected a JSON object", finish_reason=finish_reason)
        return result
