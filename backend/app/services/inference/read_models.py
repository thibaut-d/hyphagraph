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

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.mappers.relation_mapper import relation_to_read
from app.services.publication_passages import attach_passages
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.schemas.inference import ClaimInference, InferenceRead
from app.schemas.relation import RelationRead

from .claims import compute_claim_inferences, load_source_designs, load_source_trust
from .rollup import build_rollup_claims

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


async def load_display_names(db: AsyncSession, entity_ids: set[UUID]) -> dict[UUID, dict[str, str]]:
    """Display name per language for each entity (entity_terms marked is_display_name)."""
    if not entity_ids:
        return {}
    rows = await db.execute(
        select(EntityTerm.entity_id, EntityTerm.language, EntityTerm.term).where(
            EntityTerm.entity_id.in_(entity_ids),
            EntityTerm.is_display_name.is_(True),
            EntityTerm.language.is_not(None),
        )
    )
    names: dict[UUID, dict[str, str]] = {}
    for entity_id, language, term in rows.all():
        names.setdefault(entity_id, {})[language] = term
    return names


async def attach_display_names(db: AsyncSession, claims: list[ClaimInference]) -> list[ClaimInference]:
    """Fill participants', comparators' and breakdown parts' display_names in place."""
    people = [p for claim in claims for p in (*claim.participants, *claim.comparators, *claim.breakdown)]
    names = await load_display_names(db, {p.entity_id for p in people})
    for participant in people:
        participant.display_names = names.get(participant.entity_id, {})
    return claims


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
    reads = []
    for relation, current_rev in current:
        # One malformed relation must not take a whole reading down (prod 2026-12-04: an
        # object stored at the top level of scope made the fibromyalgia readings answer
        # 422); it is left out and logged, the single-relation endpoints still report it.
        try:
            reads.append(relation_to_read(relation, current_revision=current_rev, entity_slug_map=entity_slug_map))
        except ValidationError as exc:
            logger.error("Relation %s is malformed; left out of the reading: %s", relation.id, exc)
    await attach_passages(db, reads)
    return reads


async def build_inference_read(
    db: AsyncSession,
    entity_id: UUID,
    relations,
) -> InferenceRead:
    """
    Assemble the InferenceRead for an entity: its relations grouped by kind and the
    claim-level inferences computed from them (see inference/claims.py). Roll-up claims
    are served apart (build_rollup_read): they read every subtype's relations too.
    """
    reads = await relation_reads(db, relations)
    grouped: dict[str, list[RelationRead]] = defaultdict(list)
    for relation_read in reads:
        if relation_read.kind:
            grouped[relation_read.kind].append(relation_read)

    source_trust = await load_source_trust(db, {r.source_id for r in reads})
    designs = await load_source_designs(db, {r.source_id for r in reads})
    return InferenceRead(
        entity_id=entity_id,
        relations_by_kind=dict(grouped),
        entity_names=await load_display_names(db, {role.entity_id for r in reads for role in r.roles}),
        claim_inferences=await attach_display_names(db, compute_claim_inferences(reads, source_trust, designs)),
    )


async def build_rollup_read(
    db: AsyncSession,
    entity_id: UUID,
    relations,
    descendants: set[UUID],
    descendant_relations,
) -> list[ClaimInference]:
    """Roll-up claims over the entity's subtypes and subgroups (inference/rollup.py)."""
    reads = await relation_reads(db, relations)
    own_ids = {r.id for r in reads}
    extra = [r for r in await relation_reads(db, descendant_relations) if r.id not in own_ids]
    source_trust = await load_source_trust(db, {r.source_id for r in (*reads, *extra)})
    designs = await load_source_designs(db, {r.source_id for r in (*reads, *extra)})
    slugs = await resolve_entity_slugs(db, {entity_id, *descendants})
    rollups = build_rollup_claims([*reads, *extra], entity_id, descendants, source_trust, slugs, designs)
    return await attach_display_names(db, rollups)


async def build_domain_read(db: AsyncSession, relations) -> "DomainReadingRead":
    """Treatment findings read by outcome domain (inference/domains.py)."""
    from app.schemas.inference import DomainReadingRead
    from app.services.outcome_domain_service import OutcomeDomainService

    from .domains import OUTCOME_ROLE, build_domain_reading

    reads = await relation_reads(db, relations)
    outcome_ids = {r.entity_id for rel in reads for r in rel.roles or [] if r.role_type in (OUTCOME_ROLE, "outcome")}
    links = await OutcomeDomainService(db).active_links(outcome_ids)
    source_trust = await load_source_trust(db, {r.source_id for r in reads})
    slugs = await resolve_entity_slugs(db, outcome_ids)
    designs = await load_source_designs(db, {r.source_id for r in reads})
    domains, composites = build_domain_reading(reads, links, source_trust, slugs, designs)
    people = [p for c in domains for p in (*c.participants, *c.comparators, *c.breakdown)]
    names = await load_display_names(db, {p.entity_id for p in people})
    for person in people:
        person.display_names = names.get(person.entity_id, {})
    await attach_display_names(db, [c.claim for c in composites])
    return DomainReadingRead(domains=domains, composites=composites)
