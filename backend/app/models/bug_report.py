from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from app.models.base import Base


class BugReport(Base):
    """User feedback. A report never changes the graph or a published reading."""

    __tablename__ = "bug_reports"
    __table_args__ = (
        Index("uq_bug_reports_captcha_nonce", "captcha_nonce", unique=True),
    )

    id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, default=uuid4
    )
    # NULL for anonymous reports
    user_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    # bug | suggestion | content | contact. NULL for reports received before the kinds existed.
    kind: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    # reader | ai_assisted: text prepared by the reader's own assistant, sent by the reader
    origin: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="reader", default="reader"
    )
    # Erased CONTACT_RETENTION after the report is closed
    contact_email: Mapped[str | None] = mapped_column(String(320), nullable=True)
    language: Mapped[str | None] = mapped_column(String(8), nullable=True)
    # The content on screen when the report was opened from a reading
    subject_type: Mapped[str | None] = mapped_column(String(40), nullable=True)
    subject_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    subject_version: Mapped[str | None] = mapped_column(String(255), nullable=True)
    subject_title: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Unique: an answered CAPTCHA can create one report only
    captcha_nonce: Mapped[str | None] = mapped_column(String(32), nullable=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    page_url: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(512), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    # new | in_progress | fixed | declined
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="new", default="new", index=True
    )
    # For administrators only, never sent to the reporter
    internal_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    # True when the status is fixed or declined. Written with the status by BugReportService.
    resolved: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default="false", default=False
    )
    resolved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    resolved_by: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
