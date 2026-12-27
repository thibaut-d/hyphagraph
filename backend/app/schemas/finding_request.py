"""Evidence is assembled server-side and explicitly confirmed before submission."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StringConstraints

from app.schemas.base import Schema
from app.schemas.passage import AbstractMatch, Digest, PassageRead, TranscriptionRef


class FindingRef(Schema):
    claim: str = Field(pattern=r"^[a-f0-9]{16}$")
    relation: UUID
    source: UUID
    revision: UUID


Message = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)]


class Target(Schema):
    entity_id: UUID
    pin: FindingRef


CorrectionField = Literal["timeframe", "comparator", "outcome_measure"]


class RecordedContext(Schema):
    timeframe: str | None = None
    comparator: str | None = None
    outcome_measure: str | None = None
    statistical_support: str | None = None


class Evidence(Target):
    source_revision: UUID
    title: str
    original: str
    passage: PassageRead | None
    # Optional on requests frozen before context and automatic pointers were captured.
    context: RecordedContext | None = None
    transcription_ref: TranscriptionRef | None = None
    abstract_match: AbstractMatch | None = None
    focus: CorrectionField | None = None


class Preview(Schema):
    evidence: Evidence
    fingerprint: Digest


class Correction(Target):
    focus: CorrectionField | None = None
    fingerprint: Digest
    reason: Message
    proposal: Message | None = None


class SendRequest(Correction):
    reviewer_id: UUID


class DraftWrite(Correction):
    previous_id: UUID | None = None


class DraftSend(Schema):
    reviewer_id: UUID


class Activity(Schema):
    draft_version: UUID | None
    draft_number: int | None
    request_id: UUID | None
    answered: bool


class DraftRead(Schema):
    based_on_request_id: UUID | None = None
    id: UUID
    draft_id: UUID
    number: int
    created_at: datetime
    reason: str
    proposal: str | None
    evidence: Evidence
    fingerprint: Digest


class Reply(Schema):
    response: Message


class RequestRead(Schema):
    previous_request_id: UUID | None = None
    id: UUID
    author_id: UUID | None
    reviewer_id: UUID | None
    created_at: datetime
    received: bool
    evidence: Evidence
    reason: str
    proposal: str | None
    response: str | None
    answered_at: datetime | None
