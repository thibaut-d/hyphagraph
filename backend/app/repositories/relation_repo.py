from dataclasses import dataclass, field
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Row, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision


@dataclass(frozen=True)
class RelationSelection:
    """Ordered members of a claim and the complete entity revision set it came from."""

    revisions: dict[UUID, UUID]
    ordered_ids: list[UUID]
    comparator_slugs: dict[UUID, str | None]


@dataclass(slots=True)
class _CurrentRevision:
    """Fields consumed by the ordinary relation mapper, without ORM history or state."""

    id: UUID
    relation_id: UUID
    created_at: datetime
    kind: str | None
    direction: str | None
    confidence: float | None
    scope: dict[str, Any] | None
    notes: dict[str, str] | None
    created_with_llm: str | None
    status: str
    llm_review_status: str | None
    is_current: bool
    roles: list[Row[Any]] = field(default_factory=list)


@dataclass(slots=True)
class ReadingRelation:
    id: UUID
    source_id: UUID
    created_at: datetime
    revisions: tuple[_CurrentRevision]


class RelationRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, relation_id: UUID) -> Relation | None:
        stmt = (
            select(Relation)
            .where(Relation.id == relation_id)
            .options(selectinload(Relation.revisions).selectinload(RelationRevision.roles))
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def create(self, relation: Relation) -> Relation:
        self.db.add(relation)
        await self.db.flush()
        return relation

    async def list_by_source(self, source_id: UUID) -> list[Relation]:
        stmt = (
            select(Relation)
            .where(Relation.source_id == source_id)
            .where(Relation.is_rejected == False)  # noqa: E712
            .options(selectinload(Relation.revisions).selectinload(RelationRevision.roles))
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def list_by_entities(self, entity_ids: set[UUID]) -> list[Relation]:
        """Current confirmed relations involving any of these entities (one query pair)."""
        if not entity_ids:
            return []
        stmt_ids = (
            select(Relation.id)
            .join(RelationRevision)
            .join(RelationRoleRevision)
            .where(RelationRevision.is_current == True)  # noqa: E712
            .where(RelationRevision.status == "confirmed")
            .where(RelationRoleRevision.entity_id.in_(entity_ids))
            .where(Relation.is_rejected == False)  # noqa: E712
        )
        relation_ids = {row[0] for row in (await self.db.execute(stmt_ids)).all()}
        if not relation_ids:
            return []
        stmt = (
            select(Relation)
            .where(Relation.id.in_(relation_ids))
            .options(selectinload(Relation.revisions).selectinload(RelationRevision.roles))
        )
        return list((await self.db.execute(stmt)).scalars().unique().all())

    async def list_by_entity(
        self, entity_id: UUID, *, selection: RelationSelection | None = None
    ) -> list[ReadingRelation]:
        """Current confirmed relations for inference, in the ordinary entity read order.

        A stale selection yields no subset. The caller must recompute from all relations.
        No partially loaded revision collection is placed in the session identity map.
        """
        # Get relation IDs via RelationRoleRevision
        stmt_ids = (
            select(Relation.id)
            .join(RelationRevision)
            .join(RelationRoleRevision)
            .where(RelationRevision.is_current == True)  # noqa: E712
            .where(RelationRevision.status == "confirmed")
            .where(RelationRoleRevision.entity_id == entity_id)
            .where(Relation.is_rejected == False)  # noqa: E712
        )
        # Check the whole subject, including additions, withdrawals and replacements.
        # The PostgreSQL graph counters can lag commits. Never intersect stale IDs
        # with current results, since that could quietly lose a contradiction.
        query = stmt_ids.add_columns(RelationRevision.id) if selection is not None else stmt_ids
        rows = (await self.db.execute(query)).all()
        if selection is not None and dict(rows) != selection.revisions:
            return []
        relation_ids = selection.ordered_ids if selection else [row[0] for row in rows]

        if not relation_ids:
            return []

        # Keep the parent scan separate. Joining the roles here would duplicate
        # each evidence context and could reorder ties in both claims and sources.
        parents = await self.db.execute(
            select(Relation.id, Relation.source_id, Relation.created_at).where(
                Relation.id.in_(relation_ids), Relation.is_rejected.is_(False)
            )
        )
        rev = RelationRevision
        revisions = await self.db.execute(
            select(
                rev.id,
                rev.relation_id,
                rev.created_at,
                rev.kind,
                rev.direction,
                rev.confidence,
                rev.scope,
                rev.notes,
                rev.created_with_llm,
                rev.status,
                rev.llm_review_status,
                rev.is_current,
            ).where(
                rev.relation_id.in_(relation_ids),
                rev.is_current.is_(True),
                rev.status == "confirmed",
            )
        )
        current = {row["relation_id"]: _CurrentRevision(**row) for row in revisions.mappings()}
        ordered = {
            parent.id: ReadingRelation(
                parent.id, parent.source_id, parent.created_at, (current[parent.id],)
            )
            for parent in parents
            if parent.id in current
        }
        if selection is not None:
            if any(
                rid not in ordered or current[rid].id != selection.revisions[rid]
                for rid in relation_ids
            ):
                return []
            # An IN query may change tie order. Restore the original evidence order.
            relations = [ordered[rid] for rid in relation_ids]
        else:
            relations = list(ordered.values())
        by_revision = {row.id: row for row in current.values()}
        roles = await self.db.execute(
            select(RelationRoleRevision.__table__).where(
                RelationRoleRevision.relation_revision_id.in_(by_revision.keys())
            )
        )
        participating = set()
        for role in roles:
            by_revision[role.relation_revision_id].roles.append(role)
            if role.entity_id == entity_id:
                participating.add(role.relation_revision_id)
        # A concurrent revision must not attach an unrelated result to this entity.
        if selection and len(participating) != len(relations):
            return []
        return [r for r in relations if r.revisions[0].id in participating]

    async def delete(self, relation: Relation) -> None:
        await self.db.delete(relation)
