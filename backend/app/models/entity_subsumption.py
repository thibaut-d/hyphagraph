from datetime import datetime
from uuid import UUID as PyUUID

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Index, String, Text, text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from app.models.base import Base, UUIDMixin


class EntitySubsumption(Base, UUIDMixin):
    """
    "child is a kind of parent" between two entities (chronic-low-back-pain is a
    low-back-pain). The child keeps its own findings; readings of the parent can add
    them up with a per-child breakdown (TODO-graph-consolidation.md).

    Links are never deleted: they are deactivated, with who, when and why, so the
    hierarchy stays auditable.
    """

    __tablename__ = "entity_subsumptions"
    __table_args__ = (
        CheckConstraint("child_entity_id <> parent_entity_id", name="ck_entity_subsumptions_not_self"),
        # One active link per (child, parent); inactive history rows may repeat.
        Index(
            "uq_entity_subsumptions_active_pair",
            "child_entity_id",
            "parent_entity_id",
            unique=True,
            postgresql_where=text("is_active"),
            sqlite_where=text("is_active"),
        ),
        Index("ix_entity_subsumptions_child", "child_entity_id"),
        Index("ix_entity_subsumptions_parent", "parent_entity_id"),
    )

    child_entity_id: Mapped[PyUUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False
    )
    parent_entity_id: Mapped[PyUUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False
    )
    # "consolidation" (scripts/consolidate_compounds.py, two-model check) or "manual".
    origin: Mapped[str] = mapped_column(String, nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[PyUUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("true"), default=True)
    deactivated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    deactivated_by_user_id: Mapped[PyUUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    deactivation_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
