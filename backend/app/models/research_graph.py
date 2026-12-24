"""Private bookmarks for findings. Revisions never store evidence or conclusions."""

from uuid import UUID

from sqlalchemy import JSON, Boolean, ForeignKey, Index, Integer, String, UniqueConstraint, text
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


class ResearchDecision(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "research_decisions"

    review_id: Mapped[UUID] = mapped_column(ForeignKey("research_reviews.id"), unique=True)
    actor_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    action: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str] = mapped_column(String(2000))
