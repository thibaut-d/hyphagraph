"""Isolated project storage. Nothing here points at a live graph record."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin


class Authored(TimestampMixin):
    actor_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))


class WorkProject(Base, UUIDMixin, Authored):
    __tablename__ = "work_projects"

    manifest: Mapped[dict[str, object]] = mapped_column(JSON)
    digest: Mapped[str]


class WorkMember(Base):
    __tablename__ = "work_members"
    __table_args__ = (
        CheckConstraint("role IN ('coordinator','author','worker','reviewer','reference')"),
    )

    project_id: Mapped[UUID] = mapped_column(ForeignKey("work_projects.id"), primary_key=True)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    role: Mapped[str]
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ArmKey:
    project_id: Mapped[UUID] = mapped_column(ForeignKey("work_projects.id"), primary_key=True)
    arm: Mapped[str] = mapped_column(primary_key=True)


class WorkEdition(Base, ArmKey, Authored):
    __tablename__ = "work_editions"
    __table_args__ = (
        CheckConstraint("arm IN ('H0','A0','R')"),
        CheckConstraint("number > 0"),
        UniqueConstraint("project_id", "arm", "external_id"),
    )

    number: Mapped[int] = mapped_column(primary_key=True)
    external_id: Mapped[str]
    payload: Mapped[dict[str, object]] = mapped_column(JSON)
    digest: Mapped[str]


class WorkRevision(Base, ArmKey):
    """First occurrence of an immutable assertion revision in the arm's editions."""

    __tablename__ = "work_revisions"
    __table_args__ = (
        ForeignKeyConstraint(
            ["project_id", "arm", "number"],
            ["work_editions.project_id", "work_editions.arm", "work_editions.number"],
        ),
        ForeignKeyConstraint(
            ["project_id", "arm", "parent_id"],
            ["work_revisions.project_id", "work_revisions.arm", "work_revisions.revision_id"],
        ),
        Index("ix_work_lineage", "project_id", "arm", "assertion_id", "number"),
    )

    revision_id: Mapped[str] = mapped_column(primary_key=True)
    assertion_id: Mapped[str]
    parent_id: Mapped[str | None]
    number: Mapped[int]
    digest: Mapped[str]


class WorkFreeze(Base, ArmKey, Authored):
    __tablename__ = "work_freezes"
    __table_args__ = (
        ForeignKeyConstraint(
            ["project_id", "arm", "number"],
            ["work_editions.project_id", "work_editions.arm", "work_editions.number"],
        ),
    )

    snapshot_id: Mapped[UUID] = mapped_column(unique=True)
    number: Mapped[int]
    digest: Mapped[str]


class WorkEvent(Base, UUIDMixin, Authored):
    __tablename__ = "work_events"
    __table_args__ = (Index("ix_work_events_project", "project_id", "action"),)

    project_id: Mapped[UUID] = mapped_column(ForeignKey("work_projects.id"))
    action: Mapped[str]
    allowed: Mapped[bool] = mapped_column(Boolean)
    subject_id: Mapped[UUID | None]


class WorkAttempt(Base, UUIDMixin, Authored):
    """Committed before dispatch. Unsettled attempts consume their full reservation."""

    __tablename__ = "work_attempts"
    __table_args__ = (
        UniqueConstraint("project_id", "request_key", "number"),
        CheckConstraint("number > 0 AND reserved_nano >= 0"),
    )

    project_id: Mapped[UUID] = mapped_column(ForeignKey("work_projects.id"))
    request_key: Mapped[str]
    number: Mapped[int]
    retry_reason: Mapped[str | None]
    request: Mapped[dict[str, object]] = mapped_column(JSON)
    reserved_nano: Mapped[int] = mapped_column(BigInteger)


class WorkReceipt(Base, TimestampMixin):
    __tablename__ = "work_receipts"

    attempt_id: Mapped[UUID] = mapped_column(ForeignKey("work_attempts.id"), primary_key=True)
    raw: Mapped[bytes | None]
    result: Mapped[dict[str, object]] = mapped_column(JSON)
    reported: Mapped[dict[str, object] | None] = mapped_column(JSON)


class WorkCharge(Base, Authored):
    __tablename__ = "work_charges"
    __table_args__ = (CheckConstraint("cost_nano >= 0"),)

    attempt_id: Mapped[UUID] = mapped_column(
        ForeignKey("work_receipts.attempt_id"), primary_key=True
    )
    cost_nano: Mapped[int] = mapped_column(BigInteger)
    usage: Mapped[dict[str, object]] = mapped_column(JSON)
    reference: Mapped[str]


class WorkPolicy(Base, Authored):
    """Complete assessment set for a frozen arm, in append order."""

    __tablename__ = "work_policies"
    __table_args__ = (CheckConstraint("number > 0"),)

    snapshot_id: Mapped[UUID] = mapped_column(
        ForeignKey("work_freezes.snapshot_id"), primary_key=True
    )
    number: Mapped[int] = mapped_column(primary_key=True)
    payload: Mapped[dict[str, object]] = mapped_column(JSON)
    digest: Mapped[str]


class WorkReview(Base, Authored):
    """Reviewer-only journal for a specific immutable comparison."""

    __tablename__ = "work_reviews"
    __table_args__ = (
        UniqueConstraint("comparison_key", "operation_id"),
        CheckConstraint("number > 0"),
    )

    comparison_key: Mapped[str] = mapped_column(primary_key=True)
    number: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[UUID] = mapped_column(ForeignKey("work_projects.id"))
    operation_id: Mapped[UUID]
    payload: Mapped[dict[str, object]] = mapped_column(JSON)
    digest: Mapped[str]
