"""
Provider chain: use the preferred LLM provider, fall back to the next one when it is
unavailable (rejected key, exhausted credits, outage).
"""
import logging

from app.llm.base import LLMProvider, LLMProviderUnavailableError, LLMResponse
from app.schemas.common_types import JsonObject, JsonValue

logger = logging.getLogger(__name__)


class FallbackLLMProvider(LLMProvider):
    """Try providers in order. A provider that fails permanently (revoked key, no
    credits) is skipped for the rest of the process lifetime; a temporary failure
    only reroutes the current call."""

    def __init__(self, providers: list[LLMProvider]):
        self.providers = [provider for provider in providers if provider.is_available()]
        self._disabled: set[int] = set()

    def _active(self) -> list[tuple[int, LLMProvider]]:
        return [(i, p) for i, p in enumerate(self.providers) if i not in self._disabled]

    @property
    def current(self) -> LLMProvider | None:
        active = self._active()
        return active[0][1] if active else None

    @property
    def provider_name(self) -> str:  # type: ignore[override]
        return self.current.provider_name if self.current else "unknown"

    def is_available(self) -> bool:
        return self.current is not None

    def get_model_name(self) -> str:
        return self.current.get_model_name() if self.current else ""

    async def _call(self, method: str, **kwargs):
        last_error: LLMProviderUnavailableError | None = None
        for index, provider in self._active():
            try:
                return await getattr(provider, method)(**kwargs)
            except LLMProviderUnavailableError as e:
                last_error = e
                if e.permanent:
                    self._disabled.add(index)
                logger.warning(
                    "LLM provider %s (%s) unavailable: %s — %s",
                    provider.provider_name,
                    provider.get_model_name(),
                    e,
                    "disabled, switching provider" if e.permanent else "trying next provider for this call",
                )
        raise last_error or LLMProviderUnavailableError("No LLM provider available")

    async def generate(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float | None = None,
        max_tokens: int = 2000,
        **kwargs: JsonValue,
    ) -> LLMResponse:
        return await self._call(
            "generate", prompt=prompt, system_prompt=system_prompt,
            temperature=temperature, max_tokens=max_tokens, **kwargs,
        )

    async def generate_json(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float | None = None,
        max_tokens: int = 2000,
        **kwargs: JsonValue,
    ) -> JsonObject:
        return await self._call(
            "generate_json", prompt=prompt, system_prompt=system_prompt,
            temperature=temperature, max_tokens=max_tokens, **kwargs,
        )
