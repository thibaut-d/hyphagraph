"""Opt-in extraction with server-configured rates in thousandths of USD per million tokens."""

from datetime import date
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import Field, model_validator

from app.schemas.workbench import Digest, Index
from app.schemas.workbench_domain import Contract, Identifier, Text
from app.schemas.workbench_project import Submission

Limit = Annotated[int, Field(strict=True, gt=0, le=100_000_000)]


class Tariff(Contract):
    version: Identifier
    effective: date
    currency: Literal["USD"]
    input_rate: Limit
    output_rate: Limit
    cached_input_rate: Limit | None = None


class Usage(Contract):
    input_tokens: Index
    output_tokens: Index
    cached_input_tokens: Index = 0
    provider_model: Text | None = None
    provider_response_id: Text | None = None

    @model_validator(mode="after")
    def check_cache(self) -> Self:
        if self.cached_input_tokens > self.input_tokens:
            raise ValueError("cached input exceeds total input")
        return self


class Settings(Contract):
    model: Identifier
    input_limit: Limit
    output_limit: Limit
    temperature: float | None = Field(ge=0, le=2, allow_inf_nan=False)
    tariff: Tariff


class Request(Contract):
    settings: Settings
    prompt: Text
    prompt_digest: Digest
    instructions_version: Text
    segmentation: Literal["selected-anchors.1"]
    manifest_digest: Digest


class Response(Contract):
    raw: str
    usage: Usage | None


class Retry(Contract):
    previous_attempt: UUID
    reason: Text


class Issue(Contract):
    row: Index | None
    reason: Text


class Outcome(Contract):
    status: Literal["draft", "held", "timeout", "provider_error"]
    issues: tuple[Issue, ...] = ()
    submission: Submission | None = None


class AttemptResult(Contract):
    attempt_id: UUID
    number: Limit
    key: Digest
    request: Request
    retry_reason: Text | None
    raw: str | None
    outcome: Outcome | None
    usage: Usage | None
    reserved_nano: Index
    cost_nano: Index | None
    settlement: Text | None
    billed_usage: Usage | None
