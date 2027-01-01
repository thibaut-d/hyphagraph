"""What a relation looked like before entity merges, read from the merge records."""
from typing import NamedTuple
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity_merge_record import EntityMergeRecord


class PastMerge(NamedTuple):
    source: UUID
    target: UUID
    source_slug: str
    moved_roles: frozenset[str]


async def merges_into(db: AsyncSession, entity_ids: set[UUID]) -> list[PastMerge]:
    """The active merges that led to these entities, including through an earlier merge."""
    merges, seen, frontier = [], set(), set(entity_ids)
    while frontier:
        seen |= frontier
        rows = (
            await db.execute(
                select(
                    EntityMergeRecord.source_entity_id,
                    EntityMergeRecord.target_entity_id,
                    EntityMergeRecord.source_slug,
                    EntityMergeRecord.moved_role_ids,
                ).where(
                    EntityMergeRecord.target_entity_id.in_(frontier),
                    EntityMergeRecord.undone_at.is_(None),
                    EntityMergeRecord.moved_role_ids.is_not(None),
                )
            )
        ).all()
        merges += [PastMerge(s, t, slug, frozenset(moved or [])) for s, t, slug, moved in rows]
        frontier = {row.source_entity_id for row in rows} - seen
    return merges
