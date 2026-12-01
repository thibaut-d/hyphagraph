"""Tests for the Claude provider and the provider fallback chain (no network)."""
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import anthropic
import httpx2
import pytest

from app.llm.anthropic_provider import AnthropicProvider, _extract_json_text
from app.llm.base import LLMError, LLMProvider, LLMProviderUnavailableError, LLMResponse
from app.llm.fallback_provider import FallbackLLMProvider


def _message(text: str, stop_reason: str = "end_turn", stop_details=None):
    return SimpleNamespace(
        id="msg_test",
        model="claude-opus-5-5",
        stop_reason=stop_reason,
        stop_details=stop_details,
        content=[SimpleNamespace(type="thinking", thinking=""), SimpleNamespace(type="text", text=text)],
        usage=SimpleNamespace(
            input_tokens=100, output_tokens=50,
            cache_read_input_tokens=1000, cache_creation_input_tokens=0,
        ),
    )


def _provider(message=None, error: Exception | None = None, model: str = "claude-opus-5-5"):
    provider = AnthropicProvider(api_key="sk-ant-test", model=model, effort="high")
    stream_cm = MagicMock()
    stream = MagicMock()
    stream.get_final_message = AsyncMock(return_value=message)
    stream_cm.__aenter__ = AsyncMock(return_value=stream)
    stream_cm.__aexit__ = AsyncMock(return_value=False)
    stream_fn = MagicMock(side_effect=error) if error else MagicMock(return_value=stream_cm)
    provider.client = SimpleNamespace(beta=SimpleNamespace(messages=SimpleNamespace(stream=stream_fn)))
    return provider, stream_fn


def _status_error(cls, status: int, message: str):
    request = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
    return cls(message, response=httpx2.Response(status, request=request), body=None)


@pytest.mark.asyncio
async def test_generate_json_parses_answer_and_builds_request():
    provider, stream_fn = _provider(_message('Here it is:\n```json\n{"entities": []}\n```'))
    result = await provider.generate_json("Extract", system_prompt="RULES", temperature=0.3, max_tokens=8000)

    assert result == {"entities": []}
    kwargs = stream_fn.call_args.kwargs
    assert kwargs["model"] == "claude-opus-5-5"
    assert kwargs["max_tokens"] >= 32000  # room for adaptive thinking
    assert kwargs["output_config"] == {"effort": "high"}
    assert "temperature" not in kwargs  # rejected by current Claude models
    assert kwargs["system"][0]["cache_control"] == {"type": "ephemeral"}
    assert kwargs["system"][0]["text"].startswith("RULES")
    assert kwargs["fallbacks"] == "default"
    assert kwargs["betas"] == ["server-side-fallback-2026-07-01"]


@pytest.mark.asyncio
async def test_no_server_side_fallback_for_haiku():
    provider, stream_fn = _provider(_message("{}"), model="claude-haiku-5-5")
    await provider.generate_json("x")
    assert "fallbacks" not in stream_fn.call_args.kwargs


@pytest.mark.asyncio
async def test_usage_counts_cached_input():
    provider, _ = _provider(_message("ok"))
    response = await provider.generate("x")
    assert response.content == "ok"
    assert response.usage["prompt_tokens"] == 1100
    assert response.metadata["finish_reason"] == "stop"


@pytest.mark.asyncio
async def test_refusal_raises():
    provider, _ = _provider(_message("", stop_reason="refusal", stop_details=SimpleNamespace(category="bio")))
    with pytest.raises(LLMError) as exc:
        await provider.generate("x")
    assert exc.value.finish_reason == "content_filter"
    assert not isinstance(exc.value, LLMProviderUnavailableError)


@pytest.mark.asyncio
async def test_truncated_json_reports_length():
    provider, _ = _provider(_message('{"entities": [', stop_reason="max_tokens"))
    with pytest.raises(LLMError, match="truncated"):
        await provider.generate_json("x")


@pytest.mark.asyncio
async def test_rejected_key_is_permanent_unavailability():
    provider, _ = _provider(error=_status_error(anthropic.AuthenticationError, 401, "invalid x-api-key"))
    with pytest.raises(LLMProviderUnavailableError) as exc:
        await provider.generate("x")
    assert exc.value.permanent


@pytest.mark.asyncio
async def test_exhausted_credits_is_permanent_unavailability():
    error = _status_error(anthropic.BadRequestError, 400, "Your credit balance is too low to access the Anthropic API.")
    provider, _ = _provider(error=error)
    with pytest.raises(LLMProviderUnavailableError) as exc:
        await provider.generate("x")
    assert exc.value.permanent


def test_extract_json_text_strips_prose():
    assert _extract_json_text('Sure! {"a": 1} Done.') == '{"a": 1}'


class _Fake(LLMProvider):
    def __init__(self, name, error=None):
        self.provider_name = name
        self.error = error
        self.calls = 0

    async def generate(self, prompt, system_prompt=None, temperature=None, max_tokens=2000, **kwargs):
        self.calls += 1
        if self.error:
            raise self.error
        return LLMResponse(content=self.provider_name, model=self.provider_name, usage={})

    async def generate_json(self, *args, **kwargs):
        return {}

    def is_available(self):
        return True

    def get_model_name(self):
        return f"{self.provider_name}-model"


@pytest.mark.asyncio
async def test_chain_switches_permanently_when_credits_run_out():
    claude = _Fake("anthropic", LLMProviderUnavailableError("no credits", permanent=True))
    gpt = _Fake("openai")
    chain = FallbackLLMProvider([claude, gpt])

    assert (await chain.generate("x")).content == "openai"
    assert chain.provider_name == "openai"
    await chain.generate("x")
    assert claude.calls == 1  # not retried once disabled


@pytest.mark.asyncio
async def test_chain_reroutes_only_the_call_on_temporary_outage():
    claude = _Fake("anthropic", LLMProviderUnavailableError("overloaded"))
    chain = FallbackLLMProvider([claude, _Fake("openai")])
    assert (await chain.generate("x")).content == "openai"
    assert chain.provider_name == "anthropic"


@pytest.mark.asyncio
async def test_chain_does_not_hide_ordinary_errors():
    chain = FallbackLLMProvider([_Fake("anthropic", LLMError("bad json")), _Fake("openai")])
    with pytest.raises(LLMError, match="bad json"):
        await chain.generate("x")
