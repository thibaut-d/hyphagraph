"""
Tests for the LLM provider singleton in app/llm/client.py.

Covers: key-rotation invalidation, reset_llm_provider(), and the
RuntimeError raised when no key is configured.
"""
from unittest.mock import patch

import pytest

import app.llm.client as llm_client
from app.llm.client import get_llm_provider, reset_llm_provider
from app.llm.openai_provider import OpenAIProvider


@pytest.fixture(autouse=True)
def _reset_singleton():
    """Ensure the singleton is clean before and after every test, with only OpenAI
    configured unless a test says otherwise (the environment may carry real keys)."""
    reset_llm_provider()
    with patch.object(llm_client.settings, "ANTHROPIC_API_KEY", None), \
         patch.object(llm_client.settings, "LLM_PROVIDER", "auto"):
        yield
    reset_llm_provider()


class TestGetLlmProvider:
    def test_returns_openai_provider_when_key_set(self):
        with patch.object(llm_client.settings, "OPENAI_API_KEY", "key-abc"):
            provider = get_llm_provider()
        assert isinstance(provider, OpenAIProvider)

    def test_returns_same_instance_on_repeated_calls(self):
        with patch.object(llm_client.settings, "OPENAI_API_KEY", "key-abc"):
            p1 = get_llm_provider()
            p2 = get_llm_provider()
        assert p1 is p2

    def test_raises_when_no_key_configured(self):
        with patch.object(llm_client.settings, "OPENAI_API_KEY", None):
            with pytest.raises(RuntimeError, match="No LLM provider configured"):
                get_llm_provider()

    def test_reinitialises_on_key_rotation(self):
        with patch.object(llm_client.settings, "OPENAI_API_KEY", "key-old"):
            p1 = get_llm_provider()

        with patch.object(llm_client.settings, "OPENAI_API_KEY", "key-new"):
            p2 = get_llm_provider()

        assert p1 is not p2

    def test_same_key_does_not_reinitialise(self):
        with patch.object(llm_client.settings, "OPENAI_API_KEY", "key-same"):
            p1 = get_llm_provider()
            p2 = get_llm_provider()
        assert p1 is p2


class TestResetLlmProvider:
    def test_reset_forces_new_instance(self):
        with patch.object(llm_client.settings, "OPENAI_API_KEY", "key-abc"):
            p1 = get_llm_provider()
            reset_llm_provider()
            p2 = get_llm_provider()
        assert p1 is not p2

    def test_reset_is_idempotent(self):
        reset_llm_provider()
        reset_llm_provider()  # no error
        with patch.object(llm_client.settings, "OPENAI_API_KEY", "key-abc"):
            provider = get_llm_provider()
        assert provider is not None


class TestProviderChain:
    def test_claude_preferred_with_openai_fallback_when_both_keys_set(self):
        from app.llm.anthropic_provider import AnthropicProvider
        from app.llm.fallback_provider import FallbackLLMProvider

        with patch.object(llm_client.settings, "ANTHROPIC_API_KEY", "sk-ant-test"), \
             patch.object(llm_client.settings, "OPENAI_API_KEY", "key-abc"):
            provider = get_llm_provider()
        assert isinstance(provider, FallbackLLMProvider)
        assert isinstance(provider.current, AnthropicProvider)
        assert [p.provider_name for p in provider.providers] == ["anthropic", "openai"]
        assert provider.provider_name == "anthropic"

    def test_llm_provider_setting_can_put_openai_first(self):
        with patch.object(llm_client.settings, "ANTHROPIC_API_KEY", "sk-ant-test"), \
             patch.object(llm_client.settings, "OPENAI_API_KEY", "key-abc"), \
             patch.object(llm_client.settings, "LLM_PROVIDER", "openai"):
            provider = get_llm_provider()
        assert [p.provider_name for p in provider.providers] == ["openai", "anthropic"]

    def test_claude_only(self):
        from app.llm.anthropic_provider import AnthropicProvider

        with patch.object(llm_client.settings, "ANTHROPIC_API_KEY", "sk-ant-test"), \
             patch.object(llm_client.settings, "OPENAI_API_KEY", None):
            provider = get_llm_provider()
        assert isinstance(provider, AnthropicProvider)

    def test_prefill_uses_lighter_models(self):
        from app.llm.client import get_prefill_llm_provider, reset_prefill_llm_provider

        reset_prefill_llm_provider()
        with patch.object(llm_client.settings, "ANTHROPIC_API_KEY", "sk-ant-test"), \
             patch.object(llm_client.settings, "OPENAI_API_KEY", "key-abc"), \
             patch.object(llm_client.settings, "ANTHROPIC_PREFILL_MODEL", "claude-haiku-5-5"):
            provider = get_prefill_llm_provider()
        reset_prefill_llm_provider()
        assert provider.get_model_name() == "claude-haiku-5-5"

    def test_provenance_reports_the_serving_provider(self):
        from app.llm.client import current_llm_provenance

        with patch.object(llm_client.settings, "ANTHROPIC_API_KEY", "sk-ant-test"), \
             patch.object(llm_client.settings, "OPENAI_API_KEY", "key-abc"), \
             patch.object(llm_client.settings, "ANTHROPIC_MODEL", "claude-opus-5-5"):
            assert current_llm_provenance() == ("anthropic", "claude-opus-5-5")

    def test_provenance_without_provider(self):
        from app.llm.client import current_llm_provenance

        with patch.object(llm_client.settings, "OPENAI_API_KEY", None):
            assert current_llm_provenance() == (None, None)
