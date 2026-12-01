"""
Base abstract interface for LLM providers.

Defines the contract that all LLM provider implementations must follow.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass

from app.schemas.common_types import JsonObject, JsonValue


class LLMError(Exception):
    """Base exception for LLM-related errors."""

    def __init__(self, message: str, finish_reason: str | None = None):
        super().__init__(message)
        self.finish_reason = finish_reason  # e.g. "length", "content_filter", "stop"


class LLMProviderUnavailableError(LLMError):
    """The provider cannot serve requests (bad key, no credits, outage).

    A fallback provider may take over. ``permanent`` means it will not recover
    on its own (revoked key, exhausted credits) and should be skipped from now on.
    """

    def __init__(self, message: str, permanent: bool = False):
        super().__init__(message)
        self.permanent = permanent


@dataclass
class LLMResponse:
    """
    Standardized response from LLM providers.

    Attributes:
        content: The generated text response
        model: The model that generated the response
        usage: Token usage information (prompt_tokens, completion_tokens, total_tokens)
        metadata: Additional provider-specific metadata
    """
    content: str
    model: str
    usage: dict[str, int]
    metadata: dict[str, JsonValue] | None = None


class LLMProvider(ABC):
    """
    Abstract base class for LLM providers.

    All LLM provider implementations (OpenAI, Anthropic, Google, etc.)
    must inherit from this class and implement the required methods.
    """

    # Stored as provenance ("created_with_llm" provider) on extracted records.
    provider_name: str = "unknown"

    @abstractmethod
    async def generate(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float | None = None,
        max_tokens: int = 2000,
        **kwargs: JsonValue,
    ) -> LLMResponse:
        """
        Generate a completion from the LLM.

        Args:
            prompt: The user prompt/query
            system_prompt: Optional system prompt to set context/behavior
            temperature: Sampling temperature (0.0-1.0, lower = more deterministic)
            max_tokens: Maximum tokens to generate
            **kwargs: Additional provider-specific parameters

        Returns:
            LLMResponse containing the generated text and metadata

        Raises:
            LLMError: If the API call fails or returns an error
        """
        pass

    @abstractmethod
    async def generate_json(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float | None = None,
        max_tokens: int = 2000,
        **kwargs: JsonValue,
    ) -> JsonObject:
        """
        Generate a structured JSON response from the LLM.

        Uses JSON mode or function calling to ensure the response is valid JSON.

        Args:
            prompt: The user prompt/query
            system_prompt: Optional system prompt to set context/behavior
            temperature: Sampling temperature (0.0-1.0, lower = more deterministic)
            max_tokens: Maximum tokens to generate
            **kwargs: Additional provider-specific parameters

        Returns:
            Parsed JSON response as a Python dictionary

        Raises:
            LLMError: If the API call fails or returns invalid JSON
        """
        pass

    @abstractmethod
    def is_available(self) -> bool:
        """
        Check if the provider is available (API key configured, etc.).

        Returns:
            True if the provider can be used, False otherwise
        """
        pass

    @abstractmethod
    def get_model_name(self) -> str:
        """
        Get the name/identifier of the model being used.

        Returns:
            Model name (e.g., "gpt-5.4", "claude-3-sonnet")
        """
        pass
