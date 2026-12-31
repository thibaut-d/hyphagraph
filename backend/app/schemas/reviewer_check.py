"""Only verified administrators may see the reference and the verification history."""

from typing import Annotated
from uuid import UUID

from pydantic import AwareDatetime, StringConstraints

from app.schemas.base import Schema

Reference = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class VerifyReviewer(Schema):
    draft_id: UUID
    topic_id: UUID
    reference: Reference
    expires_at: AwareDatetime


class RevokeCheck(Schema):
    reason: Reason


class CheckRecord(VerifyReviewer):
    id: UUID
    verified_by: UUID
    reviewer_id: UUID
    created_at: AwareDatetime
    decision_id: UUID | None
    revoked_at: AwareDatetime | None
    revoked_by: UUID | None
    revocation_reason: str | None
