"""
"Child is a kind of parent" links between entities (TODO-graph-consolidation.md, phase 1).

The hierarchy is a directed acyclic graph: an entity may have several parents
(chronic-low-back-pain is a low-back-pain and a chronic-pain). Links are never
deleted, only deactivated with who, when and why.
"""
from collections import defaultdict, deque
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_subsumption import EntitySubsumption
from app.utils.errors import EntityNotFoundException, ValidationException

ORIGINS = frozenset({"consolidation", "manual"})


@dataclass(frozen=True)
class LinkedEntity:
    link_id: UUID
    entity_id: UUID
    slug: str
    origin: str
    reason: str | None


class EntitySubsumptionService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # ------------------------------------------------------------------ writes

    async def add_link(
        self,
        child_id: UUID,
        parent_id: UUID,
        *,
        origin: str,
        reason: str | None = None,
        user_id: UUID | None = None,
    ) -> EntitySubsumption:
        """Link child under parent. Idempotent: an existing active link is returned.

        Does not commit: callers decide the transaction (a script applies many links).
        """
        if origin not in ORIGINS:
            raise ValidationException(f"Unknown link origin '{origin}'", field="origin")
        if child_id == parent_id:
            raise ValidationException("An entity cannot be a kind of itself", field="parent_entity_id")
        await self._require_active(child_id)
        await self._require_active(parent_id)

        existing = await self._active_link(child_id, parent_id)
        if existing:
            return existing
        if child_id in await self.ancestor_ids(parent_id) | {parent_id}:
            # parent is already below child: the new link would close a cycle
            raise ValidationException(
                "This link would create a cycle in the entity hierarchy",
                field="parent_entity_id",
                context={"child_entity_id": str(child_id), "parent_entity_id": str(parent_id)},
            )
        link = EntitySubsumption(
            child_entity_id=child_id,
            parent_entity_id=parent_id,
            origin=origin,
            reason=reason,
            created_by_user_id=user_id,
        )
        self.db.add(link)
        await self.db.flush()
        return link

    async def deactivate_link(self, link_id: UUID, *, reason: str, user_id: UUID | None = None) -> None:
        link = await self.db.get(EntitySubsumption, link_id)
        if link is None or not link.is_active:
            raise ValidationException("No active hierarchy link with this id", field="link_id")
        link.is_active = False
        link.deactivated_at = datetime.now(timezone.utc)
        link.deactivated_by_user_id = user_id
        link.deactivation_reason = reason
        await self.db.flush()

    async def repoint_after_merge(self, source_id: UUID, target_id: UUID, user_id: UUID | None = None) -> None:
        """Move the merged entity's links onto the entity it was merged into.

        Links that would become self-links, duplicates or cycles are deactivated
        instead, with the merge as the reason. Does not commit.
        """
        links = (
            await self.db.execute(
                select(EntitySubsumption).where(
                    EntitySubsumption.is_active.is_(True),
                    (EntitySubsumption.child_entity_id == source_id) | (EntitySubsumption.parent_entity_id == source_id),
                )
            )
        ).scalars().all()
        for link in links:
            child = target_id if link.child_entity_id == source_id else link.child_entity_id
            parent = target_id if link.parent_entity_id == source_id else link.parent_entity_id
            reason = f"merged into {target_id}"
            if child == parent or await self._active_link(child, parent):
                await self.deactivate_link(link.id, reason=reason, user_id=user_id)
                continue
            # Remove the old link from the walk before checking the new one for a cycle.
            link.is_active = False
            await self.db.flush()
            if child in await self.ancestor_ids(parent) | {parent}:
                link.deactivated_at = datetime.now(timezone.utc)
                link.deactivated_by_user_id = user_id
                link.deactivation_reason = f"{reason} (would create a cycle)"
                await self.db.flush()
                continue
            link.child_entity_id = child
            link.parent_entity_id = parent
            link.is_active = True
            await self.db.flush()

    # ------------------------------------------------------------------ reads

    async def parents(self, entity_id: UUID) -> list[LinkedEntity]:
        return await self._linked(entity_id, upward=True)

    async def children(self, entity_id: UUID) -> list[LinkedEntity]:
        return await self._linked(entity_id, upward=False)

    async def ancestor_ids(self, entity_id: UUID) -> set[UUID]:
        return await self._walk(entity_id, upward=True)

    async def descendant_ids(self, entity_id: UUID) -> set[UUID]:
        return await self._walk(entity_id, upward=False)

    async def descendants_of_each(self, entity_ids: Iterable[UUID]) -> dict[UUID, set[UUID]]:
        """descendant_ids for many entities, from one read of the active links."""
        children: dict[UUID, set[UUID]] = defaultdict(set)
        rows = await self.db.execute(
            select(EntitySubsumption.parent_entity_id, EntitySubsumption.child_entity_id)
            .where(EntitySubsumption.is_active.is_(True))
        )
        for parent_id, child_id in rows:
            children[parent_id].add(child_id)
        found: dict[UUID, set[UUID]] = {}
        for start in entity_ids:
            seen: set[UUID] = set()
            frontier = [start]
            while frontier:
                below = children.get(frontier.pop(), set()) - seen - {start}
                seen |= below
                frontier.extend(below)
            found[start] = seen
        return found

    # ------------------------------------------------------------------ helpers

    async def _walk(self, start: UUID, *, upward: bool) -> set[UUID]:
        """Breadth-first walk over active links (excluding the start entity)."""
        source_col = EntitySubsumption.child_entity_id if upward else EntitySubsumption.parent_entity_id
        next_col = EntitySubsumption.parent_entity_id if upward else EntitySubsumption.child_entity_id
        seen: set[UUID] = set()
        frontier = deque([start])
        while frontier:
            level = list(frontier)
            frontier.clear()
            rows = await self.db.execute(
                select(next_col).where(EntitySubsumption.is_active.is_(True), source_col.in_(level))
            )
            for (entity_id,) in rows.all():
                if entity_id != start and entity_id not in seen:
                    seen.add(entity_id)
                    frontier.append(entity_id)
        return seen

    async def _linked(self, entity_id: UUID, *, upward: bool) -> list[LinkedEntity]:
        own_col = EntitySubsumption.child_entity_id if upward else EntitySubsumption.parent_entity_id
        other_col = EntitySubsumption.parent_entity_id if upward else EntitySubsumption.child_entity_id
        rows = await self.db.execute(
            select(EntitySubsumption, EntityRevision.slug)
            .join(EntityRevision, (EntityRevision.entity_id == other_col) & EntityRevision.is_current.is_(True))
            .join(Entity, Entity.id == other_col)
            .where(
                own_col == entity_id,
                EntitySubsumption.is_active.is_(True),
                Entity.is_merged.is_(False),
                Entity.is_rejected.is_(False),
            )
            .order_by(EntityRevision.slug)
        )
        return [
            LinkedEntity(
                link_id=link.id,
                entity_id=link.parent_entity_id if upward else link.child_entity_id,
                slug=slug,
                origin=link.origin,
                reason=link.reason,
            )
            for link, slug in rows.all()
        ]

    async def _active_link(self, child_id: UUID, parent_id: UUID) -> EntitySubsumption | None:
        return (
            await self.db.execute(
                select(EntitySubsumption).where(
                    EntitySubsumption.child_entity_id == child_id,
                    EntitySubsumption.parent_entity_id == parent_id,
                    EntitySubsumption.is_active.is_(True),
                )
            )
        ).scalar_one_or_none()

    async def _require_active(self, entity_id: UUID) -> None:
        entity = await self.db.get(Entity, entity_id)
        if entity is None or entity.is_merged or entity.is_rejected:
            raise EntityNotFoundException(str(entity_id), details="Entity does not exist or is no longer active")
