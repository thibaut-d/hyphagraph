from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import select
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
            .options(
                selectinload(Relation.revisions).selectinload(RelationRevision.roles)
            )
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
    ) -> list[Relation]:
        """Find all relations, or a requested subset only if its revision set still matches.

        A stale selection yields no subset. The caller must recompute from all relations.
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

        # Fetch full relations with eager loading
        stmt = (
            select(Relation)
            .where(Relation.id.in_(relation_ids))
            .options(
                selectinload(Relation.revisions).selectinload(RelationRevision.roles)
            )
        )
        result = await self.db.execute(stmt)
        relations = list(result.scalars().unique().all())
        if selection is None:
            return relations
        # An IN query may change tie order. Restore the original evidence order.
        current = {
            relation.id: relation
            for relation in relations
            if not relation.is_rejected
            and any(
                rev.is_current
                and rev.status == "confirmed"
                and rev.id == selection.revisions[relation.id]
                for rev in relation.revisions
            )
        }
        if len(current) != len(relation_ids):
            # A revision moved between the membership check and the row reads.
            return []
        return [current[rid] for rid in relation_ids]

    async def delete(self, relation: Relation) -> None:
        await self.db.delete(relation)
