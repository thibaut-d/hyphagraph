from datetime import datetime
from typing import Any
from uuid import UUID as PyUUID

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from app.models.base import Base, UUIDMixin


class EntityDecomposition(Base, UUIDMixin):
    """
    A compound entity split into its head plus a subgroup qualifier on the relations
    ("abdominal-pain" -> pain, scope subgroup.<role>.location = "abdominal"),
    TODO-graph-consolidation.md phase 2.

    Unlike a merge it records everything needed to undo it exactly: the role rows
    moved, the scope key written on each relation revision, the source entity's
    current revision and its hierarchy links before the split. It deliberately creates
    no EntityMergeRecord and no term on the head: extraction must not resolve the
    compound's name to the head alone, which would drop the qualifier.
    """

    __tablename__ = "entity_decompositions"

    source_entity_id: Mapped[PyUUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    target_entity_id: Mapped[PyUUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_slug: Mapped[str] = mapped_column(String, nullable=False)
    target_slug: Mapped[str] = mapped_column(String, nullable=False)
    # The source's current revision before the split (restored on undo).
    source_revision_id: Mapped[PyUUID] = mapped_column(PGUUID(as_uuid=True), nullable=False)
    qualifier_key: Mapped[str] = mapped_column(String, nullable=False)
    qualifier_value: Mapped[str] = mapped_column(String, nullable=False)
    # [{role_id, relation_revision_id, role_type, scope_key}] (scope_key None: nothing written)
    moved_roles: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    # Hierarchy links touching the source before the split: [{id, child, parent}]
    links_before: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    # Groups the decompositions of one consolidation run (undo a whole run).
    run_label: Mapped[str | None] = mapped_column(String, nullable=True, index=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[PyUUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    undone_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    undone_by_user_id: Mapped[PyUUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    undo_note: Mapped[str | None] = mapped_column(Text, nullable=True)
