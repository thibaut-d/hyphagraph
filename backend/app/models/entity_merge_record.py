from sqlalchemy import JSON, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func
from uuid import UUID as PyUUID

from app.models.base import Base, UUIDMixin


class EntityMergeRecord(Base, UUIDMixin):
    """Audit trail for entity merge operations."""

    __tablename__ = "entity_merge_records"

    source_entity_id: Mapped[PyUUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("entities.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_entity_id: Mapped[PyUUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("entities.id", ondelete="CASCADE"),
        nullable=False,
    )
    merged_by_user_id: Mapped[PyUUID | None] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    source_slug: Mapped[str] = mapped_column(String, nullable=False)
    target_slug: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # Undo data (migration 034). Null on merges recorded before it: those cannot be undone.
    source_revision_id: Mapped[PyUUID | None] = mapped_column(PGUUID(as_uuid=True), nullable=True)
    moved_role_ids: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # Source roles deleted because the target already held the same role in that revision.
    removed_roles: Mapped[list | None] = mapped_column(JSON, nullable=True)
    added_term_id: Mapped[PyUUID | None] = mapped_column(PGUUID(as_uuid=True), nullable=True)
    links_before: Mapped[list | None] = mapped_column(JSON, nullable=True)
    run_label: Mapped[str | None] = mapped_column(String, nullable=True, index=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    undone_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    undone_by_user_id: Mapped[PyUUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    undo_note: Mapped[str | None] = mapped_column(Text, nullable=True)
