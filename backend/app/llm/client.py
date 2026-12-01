"""
LLM client singleton for application-wide access.

Provides a convenient way to access the configured LLM provider
throughout the application.
"""
import logging

from app.config import settings
from app.llm.anthropic_provider import AnthropicProvider
from app.llm.base import LLMProvider
from app.llm.fallback_provider import FallbackLLMProvider
from app.llm.openai_provider import OpenAIProvider

logger = logging.getLogger(__name__)

# Singleton instances and the configuration they were built with.
_llm_provider: LLMProvider | None = None
_llm_provider_key: tuple | None = None

_prefill_llm_provider: LLMProvider | None = None
_prefill_llm_provider_key: tuple | None = None


def _provider_order() -> list[str]:
    """Provider preference: LLM_PROVIDER = "auto" (Claude first, then OpenAI),
    "anthropic" or "openai" (that one first, the other as fallback)."""
    preferred = (settings.LLM_PROVIDER or "auto").strip().lower()
    if preferred == "openai":
        return ["openai", "anthropic"]
    return ["anthropic", "openai"]


def _config_fingerprint(prefill: bool) -> tuple:
    return (
        settings.LLM_PROVIDER,
        settings.ANTHROPIC_API_KEY,
        settings.OPENAI_API_KEY,
        settings.ANTHROPIC_PREFILL_MODEL if prefill else settings.ANTHROPIC_MODEL,
        settings.ANTHROPIC_PREFILL_EFFORT if prefill else settings.ANTHROPIC_EFFORT,
        settings.OPENAI_PREFILL_MODEL if prefill else settings.OPENAI_MODEL,
    )


def _build_provider(prefill: bool) -> LLMProvider:
    providers: list[LLMProvider] = []
    for name in _provider_order():
        if name == "anthropic" and settings.ANTHROPIC_API_KEY:
            providers.append(
                AnthropicProvider(
                    model=settings.ANTHROPIC_PREFILL_MODEL if prefill else settings.ANTHROPIC_MODEL,
                    effort=settings.ANTHROPIC_PREFILL_EFFORT if prefill else settings.ANTHROPIC_EFFORT,
                )
            )
        elif name == "openai" and settings.OPENAI_API_KEY:
            providers.append(
                OpenAIProvider(model=settings.OPENAI_PREFILL_MODEL if prefill else settings.OPENAI_MODEL)
            )
    if not providers:
        raise RuntimeError(
            "No LLM provider configured. Please set ANTHROPIC_API_KEY or OPENAI_API_KEY in .env"
        )
    logger.info(
        "Initializing %sLLM provider chain: %s",
        "prefill " if prefill else "",
        " -> ".join(f"{p.provider_name}:{p.get_model_name()}" for p in providers),
    )
    return providers[0] if len(providers) == 1 else FallbackLLMProvider(providers)


def get_llm_provider() -> LLMProvider:
    """
    Get the configured LLM provider instance.

    Claude is preferred when ANTHROPIC_API_KEY is set, with OpenAI as automatic
    fallback (rejected key, exhausted credits, outage). The singleton is rebuilt
    when the keys or models change, so a key rotation takes effect without a
    process restart.

    Raises:
        RuntimeError: If no LLM provider is configured
    """
    global _llm_provider, _llm_provider_key

    fingerprint = _config_fingerprint(prefill=False)
    if _llm_provider is None or _llm_provider_key != fingerprint:
        if _llm_provider is not None:
            logger.info("LLM configuration changed — reinitialising LLM provider")
        _llm_provider = _build_provider(prefill=False)
        _llm_provider_key = fingerprint
    return _llm_provider


def get_prefill_llm_provider() -> LLMProvider:
    """
    Get the LLM provider for entity prefill and suggest tasks (lighter models:
    ANTHROPIC_PREFILL_MODEL / OPENAI_PREFILL_MODEL). Same fallback and rotation
    semantics as get_llm_provider().
    """
    global _prefill_llm_provider, _prefill_llm_provider_key

    fingerprint = _config_fingerprint(prefill=True)
    if _prefill_llm_provider is None or _prefill_llm_provider_key != fingerprint:
        if _prefill_llm_provider is not None:
            logger.info("LLM configuration changed — reinitialising prefill LLM provider")
        _prefill_llm_provider = _build_provider(prefill=True)
        _prefill_llm_provider_key = fingerprint
    return _prefill_llm_provider


def reset_llm_provider() -> None:
    """Reset the LLM provider singleton.

    Forces the next call to get_llm_provider() to create a fresh instance.
    Intended for use in tests and after runtime configuration changes.
    """
    global _llm_provider, _llm_provider_key
    _llm_provider = None
    _llm_provider_key = None


def reset_prefill_llm_provider() -> None:
    """Reset the prefill LLM provider singleton.

    Forces the next call to get_prefill_llm_provider() to create a fresh instance.
    Intended for use in tests and after runtime configuration changes.
    """
    global _prefill_llm_provider, _prefill_llm_provider_key
    _prefill_llm_provider = None
    _prefill_llm_provider_key = None


def current_llm_provenance() -> tuple[str | None, str | None]:
    """(provider name, model name) of the provider that currently serves extraction,
    for provenance records. (None, None) when no provider is configured."""
    try:
        provider = get_llm_provider()
    except RuntimeError:
        return None, None
    return provider.provider_name, provider.get_model_name()


def is_llm_available() -> bool:
    """
    Check if any LLM provider is available.

    Returns:
        True if an LLM provider is configured and available
    """
    try:
        provider = get_llm_provider()
        return provider.is_available()
    except RuntimeError:
        return False


# Convenience alias
llm = get_llm_provider
