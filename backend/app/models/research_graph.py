"""Private bookmarks for findings. Revisions never store evidence or conclusions."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin


class ResearchGraph(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "research_graphs"
    __table_args__ = (Index("ix_research_graphs_owner_topic", "owner_id", "entity_id"),)

    owner_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    entity_id: Mapped[UUID | None] = mapped_column(ForeignKey("entities.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(String(120))


class ResearchGraphRevision(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "research_graph_revisions"
    __table_args__ = (
        UniqueConstraint("graph_id", "number", name="uq_research_graph_version"),
        Index(
            "ix_research_graph_current",
            "graph_id",
            unique=True,
            postgresql_where=text("is_current = true"),
            sqlite_where=text("is_current = 1"),
        ),
    )

    graph_id: Mapped[UUID] = mapped_column(ForeignKey("research_graphs.id"))
    created_by_user_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    number: Mapped[int] = mapped_column(Integer)
    based_on: Mapped[int | None] = mapped_column(Integer)
    is_current: Mapped[bool] = mapped_column(Boolean)
    pins: Mapped[list[dict[str, str]]] = mapped_column(JSON)
    source_versions: Mapped[dict[str, str] | None] = mapped_column(JSON, nullable=True)
    field_edits: Mapped[list[dict] | None] = mapped_column(JSON, nullable=True)


class SelectionReading(Base):
    """The immutable proposal belongs to an exact graph revision and selected relation."""

    __tablename__ = "selection_readings"
    revision_id: Mapped[UUID] = mapped_column(
        ForeignKey("research_graph_revisions.id"), primary_key=True
    )
    relation_id: Mapped[UUID] = mapped_column(primary_key=True)
    request_id: Mapped[UUID] = mapped_column(ForeignKey("finding_requests.id"))
    support: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class ResearchQuestion(Base, UUIDMixin, TimestampMixin):
    """Private notes on an ordered pair, outside the review and inference payloads."""

    __tablename__ = "research_questions"
    revision_id: Mapped[UUID] = mapped_column(ForeignKey("research_graph_revisions.id"), index=True)
    author_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    previous_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("research_questions.id"), unique=True
    )
    via: Mapped[UUID]
    text: Mapped[str] = mapped_column(String(500))
    focus: Mapped[str | None] = mapped_column(String(300))
    evidence: Mapped[list[dict]] = mapped_column(JSON)


class FindingDraft(Base, UUIDMixin, TimestampMixin):
    """Only the author can access unsent versions, even after submission."""

    __tablename__ = "finding_drafts"
    __table_args__ = (
        UniqueConstraint("draft_id", "number", name="uq_finding_draft_version"),
        Index("ix_finding_draft_submission", "request_id", unique=True),
        Index(
            "uq_current_finding_draft",
            "author_id",
            "revision_id",
            unique=True,
            postgresql_where=text("is_current = true"),
            sqlite_where=text("is_current = 1"),
        ),
    )
    author_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    draft_id: Mapped[UUID]
    number: Mapped[int]
    is_current: Mapped[bool]
    revision_id: Mapped[UUID]
    evidence: Mapped[dict] = mapped_column(JSON)
    reason: Mapped[str] = mapped_column(String(1500))
    proposal: Mapped[str | None] = mapped_column(String(1500))
    request_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("finding_requests.id", ondelete="SET NULL")
    )
    based_on_request_id: Mapped[UUID | None] = mapped_column(ForeignKey("finding_requests.id"))


class FindingRequest(Base, UUIDMixin, TimestampMixin):
    """The evidence snapshot stays available even if a source changes later."""

    __tablename__ = "finding_requests"
    __table_args__ = (
        Index(
            "uq_open_finding_request",
            "author_id",
            "revision_id",
            unique=True,
            postgresql_where=text("answered_at IS NULL"),
            sqlite_where=text("answered_at IS NULL"),
        ),
    )

    author_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    reviewer_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    revision_id: Mapped[UUID]
    evidence: Mapped[dict] = mapped_column(JSON)
    reason: Mapped[str] = mapped_column(String(1500))
    proposal: Mapped[str | None] = mapped_column(String(1500))
    response: Mapped[str | None] = mapped_column(String(1500))
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ResearchReview(Base, UUIDMixin, TimestampMixin):
    """The named reviewer may inspect exactly this revision and its evidence boundary."""

    __tablename__ = "research_reviews"

    revision_id: Mapped[UUID] = mapped_column(
        ForeignKey("research_graph_revisions.id"), unique=True
    )
    reviewer_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    question: Mapped[str] = mapped_column(String(500))
    context: Mapped[list[dict[str, str]]] = mapped_column(JSON)


class EvidenceOpinion(Base, UUIDMixin, TimestampMixin):
    """Append-only advice on one compared publication, independent of clearance."""

    __tablename__ = "evidence_opinions"

    review_id: Mapped[UUID] = mapped_column(ForeignKey("research_reviews.id"), index=True)
    actor_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    boundary: Mapped[dict] = mapped_column(JSON)
    token: Mapped[str] = mapped_column(String(64), unique=True)
    graph: Mapped[str] = mapped_column(String(16))
    card: Mapped[str | None] = mapped_column(String(16))
    reason: Mapped[str] = mapped_column(String(1200))


class ResearchCorrection(Base):
    """Private interpretation attached to one resubmission, never to the public finding."""

    __tablename__ = "research_corrections"

    review_id: Mapped[UUID] = mapped_column(ForeignKey("research_reviews.id"), primary_key=True)
    parent_id: Mapped[UUID] = mapped_column(ForeignKey("research_reviews.id"), unique=True)
    items: Mapped[list[dict]] = mapped_column(JSON)


class ResearchDecision(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "research_decisions"

    field_check: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    review_id: Mapped[UUID] = mapped_column(ForeignKey("research_reviews.id"), unique=True)
    actor_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    action: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str] = mapped_column(String(2000))


class ReuseEvent(Base, UUIDMixin, TimestampMixin):
    """Append-only proposals and decisions for an exact documentary item."""

    __tablename__ = "reuse_events"
    __table_args__ = (
        UniqueConstraint("review_id", "relation_id", "number", name="uq_reuse_sequence"),
    )

    review_id: Mapped[UUID] = mapped_column(ForeignKey("research_reviews.id"))
    relation_id: Mapped[UUID]
    number: Mapped[int]
    actor_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    action: Mapped[str] = mapped_column(String(12))
    reason: Mapped[str] = mapped_column(String(1000))
    meaning: Mapped[dict | None] = mapped_column(JSON)
    evidence: Mapped[dict] = mapped_column(JSON)


class PhysicianRun(Base, UUIDMixin, TimestampMixin):
    """Private, append-only record of an AI proposal on one saved selection."""

    __tablename__ = "physician_runs"

    revision_id: Mapped[UUID] = mapped_column(ForeignKey("research_graph_revisions.id"), index=True)
    author_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    question: Mapped[str] = mapped_column(String(240))
    model: Mapped[str] = mapped_column(String(200))
    prompt_sha256: Mapped[str] = mapped_column(String(64))
    context: Mapped[list[dict]] = mapped_column(JSON)
    original: Mapped[str] = mapped_column(String)
    proposal: Mapped[dict | None] = mapped_column(JSON)


class PractitionerDraft(Base, UUIDMixin, TimestampMixin):
    """Editorial proposals only. No draft can contribute to inference."""

    __tablename__ = "practitioner_drafts"
    __table_args__ = (
        UniqueConstraint("clearance_id", "number", name="uq_practitioner_draft_number"),
    )

    clearance_id: Mapped[UUID] = mapped_column(ForeignKey("research_decisions.id"))
    ai_run_id: Mapped[UUID | None] = mapped_column(ForeignKey("physician_runs.id"))
    number: Mapped[int] = mapped_column(Integer)
    author_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    question: Mapped[str] = mapped_column(String(240))
    scope: Mapped[str] = mapped_column(String(500))
    wording: Mapped[str] = mapped_column(String(1200))
    limits: Mapped[str] = mapped_column(String(900))
    citations: Mapped[list[dict[str, str]] | None] = mapped_column(JSON, nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class EditorialDecision(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "editorial_decisions"
    human_confirmed: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=text("false")
    )

    draft_id: Mapped[UUID] = mapped_column(ForeignKey("practitioner_drafts.id"), unique=True)
    actor_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    action: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str] = mapped_column(String(2000))


class ReviewerCheck(Base, UUIDMixin, TimestampMixin):
    """Private verification of a document for one submitted wording. Never a user role."""

    __tablename__ = "reviewer_checks"
    __table_args__ = (
        Index(
            "uq_review_check_open",
            "draft_id",
            unique=True,
            postgresql_where=text("revoked_at IS NULL"),
            sqlite_where=text("revoked_at IS NULL"),
        ),
    )
    draft_id: Mapped[UUID] = mapped_column(ForeignKey("practitioner_drafts.id"))
    topic_id: Mapped[UUID]
    reviewer_id: Mapped[UUID] = mapped_column(index=True)
    verified_by: Mapped[UUID]
    reference: Mapped[str] = mapped_column(String(240))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    decision_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("editorial_decisions.id"), unique=True
    )
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_by: Mapped[UUID | None]
    revocation_reason: Mapped[str | None] = mapped_column(String(500))


class PhysicianPublication(Base, UUIDMixin, TimestampMixin):
    """Public reference to one immutable text. Withdrawal never reactivates an older text."""

    __tablename__ = "physician_publications"
    __table_args__ = (
        Index(
            "uq_physician_current",
            "clearance_id",
            unique=True,
            postgresql_where=text("withdrawn_at IS NULL"),
            sqlite_where=text("withdrawn_at IS NULL"),
        ),
    )
    clearance_id: Mapped[UUID] = mapped_column(ForeignKey("research_decisions.id"))
    draft_id: Mapped[UUID] = mapped_column(ForeignKey("practitioner_drafts.id"))
    entry: Mapped[str] = mapped_column(String(16))
    publisher_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    withdrawn_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    withdrawn_by: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
