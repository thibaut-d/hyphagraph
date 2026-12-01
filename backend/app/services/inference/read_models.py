"""
Inference read-model builders.

Boundary rules:
- This module assembles InferenceRead responses from live relations; claim scores are
  computed on the fly by inference/claims.py (cheap: one entity's relations).
- Slug resolution reads current EntityRevision rows; slugs reflect the latest revision
  at query time.
"""
import logging
from collections import defaultdict
from typing import TypedDict
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.mappers.relation_mapper import relation_to_read
from app.models.entity_revision import EntityRevision
from app.schemas.inference import InferenceRead
from app.schemas.relation import RelationRead

from .claims import compute_claim_inferences, load_source_trust

logger = logging.getLogger(__name__)


class ScopeFilter(TypedDict, total=False):
    """Arbitrary key-value pairs used to filter relations by their current-revision scope field."""


async def resolve_entity_slugs(
    db: AsyncSession,
    entity_ids: set[UUID],
) -> dict[UUID, str]:
    """
    Fetch the current slug for each entity in entity_ids.

    Returns a mapping of entity_id → slug using the is_current=True revision.
    Missing or unknown entity IDs are omitted from the result.

    Mapping shape: `{entity_id: current_slug}` for the current confirmed revision row.
    """
    if not entity_ids:
        return {}

    result = await db.execute(
        select(EntityRevision.entity_id, EntityRevision.slug).where(
            EntityRevision.entity_id.in_(entity_ids),
            EntityRevision.is_current.is_(True),
        )
    )
    return {row.entity_id: row.slug for row in result.all()}


def matches_scope(relation, scope_filter: ScopeFilter) -> bool:
    """
    Return True if relation's current revision scope contains all scope_filter key-value pairs.

    Relations without a current revision or without a scope field always return False.
    """
    if not relation.revisions:
        return False

    current_rev = next((revision for revision in relation.revisions if revision.is_current), None)
    if not current_rev:
        return False

    relation_scope = current_rev.scope
    if relation_scope is None:
        return False

    for key, value in scope_filter.items():
        if key not in relation_scope or relation_scope[key] != value:
            return False

    return True


async def relation_reads(db: AsyncSession, relations) -> list[RelationRead]:
    """RelationRead views of the current revisions, with entity slugs resolved."""
    current = []
    entity_ids: set[UUID] = set()
    for relation in relations:
        current_rev = next((revision for revision in relation.revisions if revision.is_current), None)
        if not current_rev:
            logger.warning("Relation %s has no current revision; skipping in inference", relation.id)
            continue
        current.append((relation, current_rev))
        entity_ids.update(role.entity_id for role in current_rev.roles or [])

    entity_slug_map = await resolve_entity_slugs(db, entity_ids)
    return [
        relation_to_read(relation, current_revision=current_rev, entity_slug_map=entity_slug_map)
        for relation, current_rev in current
    ]


async def build_inference_read(
    db: AsyncSession,
    entity_id: UUID,
    relations,
) -> InferenceRead:
    """
    Assemble the InferenceRead for an entity: its relations grouped by kind, and the
    claim-level inferences computed from them (see inference/claims.py).
    """
    reads = await relation_reads(db, relations)
    grouped: dict[str, list[RelationRead]] = defaultdict(list)
    for relation_read in reads:
        if relation_read.kind:
            grouped[relation_read.kind].append(relation_read)

    source_trust = await load_source_trust(db, {r.source_id for r in reads})
    return InferenceRead(
        entity_id=entity_id,
        relations_by_kind=dict(grouped),
        claim_inferences=compute_claim_inferences(reads, source_trust),
    )
