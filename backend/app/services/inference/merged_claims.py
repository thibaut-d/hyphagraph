"""Former claim ids: an entity merge changes the id of every claim it takes part in.

A claim id hashes its participants, and a merge record lists the roles it moved. Putting
those roles back gives the exact ids a claim had before, so a saved link still opens it.
"""
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity_merge_record import EntityMergeRecord
from app.schemas.relation import RelationRead
from app.services.inference.claims import _claim_identity


async def _merges_into(db: AsyncSession, entity_ids: set[UUID]) -> list[tuple[UUID, UUID, set[str]]]:
    """(source, target, moved role ids) of the active merges that led to these entities."""
    merges, seen, frontier = [], set(), set(entity_ids)
    while frontier:
        seen |= frontier
        rows = (
            await db.execute(
                select(
                    EntityMergeRecord.source_entity_id,
                    EntityMergeRecord.target_entity_id,
                    EntityMergeRecord.moved_role_ids,
                ).where(
                    EntityMergeRecord.target_entity_id.in_(frontier),
                    EntityMergeRecord.undone_at.is_(None),
                    EntityMergeRecord.moved_role_ids.is_not(None),
                )
            )
        ).all()
        merges += [(source, target, set(moved or [])) for source, target, moved in rows]
        frontier = {source for source, _, _ in rows} - seen
    return merges


def _former_ids(relation: RelationRead, merges: list[tuple[UUID, UUID, set[str]]]) -> set[str]:
    """Every claim id this relation had before one or more of the merges."""
    start = tuple(role.entity_id for role in relation.roles or [])
    states, todo, ids = {start}, [start], set()
    while todo:
        state = todo.pop()
        for source, target, moved in merges:
            former = tuple(
                source if entity == target and str(role.id) in moved else entity
                for role, entity in zip(relation.roles, state)
            )
            if former in states:
                continue
            states.add(former)
            todo.append(former)
            roles = [role.model_copy(update={"entity_id": e}) for role, e in zip(relation.roles, former)]
            identity = _claim_identity(relation.model_copy(update={"roles": roles}))
            if identity:
                ids.add(identity[0])
    return ids


async def current_claim_id(
    db: AsyncSession, relations: list[RelationRead], former_id: str,
) -> str | None:
    """The claim that now holds the findings of a former claim id. None when no merge
    explains that id, or when its findings are now spread over several claims."""
    merges = await _merges_into(db, {role.entity_id for r in relations for role in r.roles or []})
    if not merges:
        return None
    found = {
        identity[0]
        for relation in relations
        if former_id in _former_ids(relation, merges) and (identity := _claim_identity(relation))
    }
    return found.pop() if len(found) == 1 else None
