from datetime import datetime
from uuid import UUID
from typing import Literal, Optional

from pydantic import EmailStr, Field, model_validator

from app.schemas.base import Schema

ReportKind = Literal["bug", "suggestion", "content", "contact"]
ReportOrigin = Literal["reader", "ai_assisted"]
ReportStatus = Literal["new", "in_progress", "fixed", "declined"]


class CaptchaChallenge(Schema):
    """Math CAPTCHA challenge. The question is a bare operation the client can translate around."""

    token: str
    question: str


class ReportSubject(Schema):
    """The exact content a reader was looking at."""

    type: Literal["consultation", "synthesis", "finding", "claim", "study"]
    id: str = Field(..., min_length=1, max_length=255)
    version: Optional[str] = Field(None, max_length=255)
    title: str = Field(..., min_length=1, max_length=500)


class BugReportCreate(Schema):
    """Payload for submitting a bug report."""

    message: str = Field(..., min_length=10, max_length=4000)
    # Optional so that a page loaded before this release can still report
    kind: Optional[ReportKind] = None
    origin: ReportOrigin = "reader"
    contact_email: Optional[EmailStr] = None
    language: Optional[str] = Field(None, max_length=8)
    subject: Optional[ReportSubject] = None
    # Opened as a link by administrators: web addresses only
    page_url: Optional[str] = Field(None, max_length=2048, pattern=r"^https?://")
    user_agent: Optional[str] = Field(None, max_length=512)
    # Required only for anonymous submissions
    captcha_token: Optional[str] = None
    captcha_answer: Optional[str] = None

    @model_validator(mode="after")
    def _contact_can_be_answered(self) -> "BugReportCreate":
        if self.kind == "contact" and self.contact_email is None:
            raise ValueError("A contact message needs an email address")
        return self


class BugReportRead(Schema):
    """Admin-visible bug report."""

    id: UUID
    user_id: Optional[UUID] = None
    user_email: Optional[str] = None
    kind: Optional[str] = None
    origin: ReportOrigin
    contact_email: Optional[str] = None
    language: Optional[str] = None
    subject_type: Optional[str] = None
    subject_id: Optional[str] = None
    subject_version: Optional[str] = None
    subject_title: Optional[str] = None
    message: str
    page_url: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime
    status: ReportStatus
    internal_note: Optional[str] = None
    resolved: bool = False
    resolved_at: Optional[datetime] = None
    resolved_by: Optional[UUID] = None


class BugReportPage(Schema):
    """One page of reports. Counts cover every report of the selected kind."""

    items: list[BugReportRead]
    total: int
    open_count: int  # new and in progress
    counts: dict[ReportStatus, int]


class BugReportUpdate(Schema):
    """Handling of a report (admin only). Omitted fields keep their value."""

    status: Optional[ReportStatus] = None
    internal_note: Optional[str] = Field(None, max_length=4000)

    @model_validator(mode="after")
    def _changes_something(self) -> "BugReportUpdate":
        if self.status is None and "internal_note" not in self.model_fields_set:
            raise ValueError("Provide a status or an internal note")
        return self
