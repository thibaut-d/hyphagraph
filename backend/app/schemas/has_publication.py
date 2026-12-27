"""HAS publication commands never accept text, evidence or a validation status."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, Field

from app.schemas.base import Schema
from app.schemas.physician_preparation import Citation
from app.schemas.research_review import Entry, PublicationRef, PublishedCard
from app.schemas.reviewer_check import Reason, Reference


class PublishGuidance(Schema):
    run_id: UUID
    entry: Entry


class Assign(Schema):
    action: Literal["submit"]
    reviewer_id: UUID


class Verify(Schema):
    action: Literal["verify"]
    reviewer_id: UUID
    reference: Reference
    expires_at: AwareDatetime


class Approve(Schema):
    action: Literal["approve"]
    human_confirmed: bool = Field(strict=True)


class Reject(Schema):
    action: Literal["revoke", "revise"]
    reason: Reason


class Withdraw(Schema):
    action: Literal["withdraw"]


GuidanceCommand = Annotated[
    Assign | Verify | Approve | Reject | Withdraw, Field(discriminator="action")
]


class GuidanceTask(PublicationRef):
    question: str
    role: Literal["author", "reviewer", "admin"]
    reviewer_id: UUID | None
    status: Literal[
        "published", "pending", "ready", "validated", "expired", "revoked", "revise", "stale"
    ]
    expires_at: datetime | None
    correction: str | None
    reference: str | None


class PublishedGuidance(PublishedCard):
    citations: list[Citation]
