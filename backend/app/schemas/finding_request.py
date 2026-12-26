"""Evidence is assembled server-side and explicitly confirmed before submission."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import StringConstraints

from app.schemas.base import Schema
from app.schemas.passage import Digest, PassageRead
from app.schemas.research_graph import FindingRef

Message = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)]


class Target(Schema):
    entity_id: UUID
    pin: FindingRef


class Evidence(Target):
    source_revision: UUID
    title: str
    original: str
    passage: PassageRead | None


class Preview(Schema):
    evidence: Evidence
    fingerprint: Digest


class SendRequest(Target):
    reviewer_id: UUID
    fingerprint: Digest
    reason: Message
    proposal: Message | None = None


class Reply(Schema):
    response: Message


class RequestRead(Schema):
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
