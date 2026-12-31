"""An explicit release of an immutable HAS response, independent of study votes."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin


class HasPublication(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "has_publications"
    __table_args__ = (
        Index(
            "uq_has_active_run",
            "run_id",
            unique=True,
            postgresql_where=text("withdrawn_at IS NULL"),
            sqlite_where=text("withdrawn_at IS NULL"),
        ),
    )

    run_id: Mapped[UUID] = mapped_column(ForeignKey("long_running_jobs.id", ondelete="CASCADE"))
    publisher_id: Mapped[UUID] = mapped_column(index=True)
    entry: Mapped[str] = mapped_column(String(16))
    number: Mapped[int]
    content_sha256: Mapped[str] = mapped_column(String(64))
    reviewer_id: Mapped[UUID | None] = mapped_column(index=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    verified_by: Mapped[UUID | None]
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reference: Mapped[str | None] = mapped_column(String(240))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    validated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_by: Mapped[UUID | None]
    revocation_reason: Mapped[str | None] = mapped_column(String(500))
    withdrawn_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    withdrawn_by: Mapped[UUID | None]
    correction: Mapped[str | None] = mapped_column(String(500))
