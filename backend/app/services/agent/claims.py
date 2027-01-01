"""Readings reduced for assistants. No score is computed here: see services/inference."""
import asyncio
from collections import defaultdict
from uuid import UUID

from pydantic import TypeAdapter
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.schemas.agent import AgentClaim
from app.schemas.inference import ClaimInference, ClaimParticipant, InferenceRead
from app.services.inference.response_cache import READINGS, graph_stamp, reading_key
from app.services.inference_service import InferenceService
from app.services.query_predicates import canonical_relation_predicate

_READING = TypeAdapter(InferenceRead)
_CLAIMS = TypeAdapter(list[AgentClaim])
_SAME_FIELDS = set(AgentClaim.model_fields) - {"others", "disputed"}
# One computation at a time per reading: a cold one takes seconds on a single process.
_LOCKS: defaultdict[tuple, asyncio.Lock] = defaultdict(asyncio.Lock)


def is_disputed(claim: ClaimInference) -> bool:
    """Any recorded opposition, with no threshold: a disagreement of 0 can hide one."""
    return bool(
        (claim.supporting_count and claim.contradicting_count)
        or claim.contested
        or claim.disagreement > 0
        or claim.reviews_disagreeing
        or claim.set_aside_disagreeing
    )


def compact(claim: ClaimInference, others: list[ClaimParticipant]) -> AgentClaim:
    return AgentClaim(**claim.model_dump(include=_SAME_FIELDS), others=others, disputed=is_disputed(claim))


async def _own(db: AsyncSession, entity_id: UUID) -> list[AgentClaim]:
    # The site's entity page computes the same reading, and a release warms the largest ones.
    body = READINGS.get(reading_key("inference", entity_id, None), await graph_stamp(db))
    reading = _READING.validate_json(body) if body else await InferenceService(db).infer_for_entity(entity_id)
    roles = {r.id: r.roles for rows in reading.relations_by_kind.values() for r in rows}
    result = []
    for claim in reading.claim_inferences:
        known = {p.entity_id for p in (*claim.participants, *claim.comparators)}
        others: dict[UUID, ClaimParticipant] = {}
        for relation_id in claim.relation_ids:
            for role in roles[relation_id]:
                if role.entity_id not in known:
                    others.setdefault(role.entity_id, ClaimParticipant(
                        role_type=role.role_type, entity_id=role.entity_id, entity_slug=role.entity_slug,
                        display_names=reading.entity_names.get(role.entity_id, {}),
                    ))
        result.append(compact(claim, list(others.values())))
    return result


async def _rollups(db: AsyncSession, entity_id: UUID) -> list[AgentClaim]:
    return [compact(claim, []) for claim in await InferenceService(db).rollups_for_entity(entity_id)]


async def _cached(db: AsyncSession, kind: str, entity_id: UUID, compute) -> list[AgentClaim]:
    key = reading_key(kind, entity_id, None)
    async with _LOCKS[key]:
        stamp = await graph_stamp(db)
        body = READINGS.get(key, stamp)
        if body is not None:
            return _CLAIMS.validate_json(body)
        claims = await compute(db, entity_id)
        READINGS.put(key, stamp, _CLAIMS.dump_json(claims))
        return claims


async def compact_claims(db: AsyncSession, entity_id: UUID) -> list[AgentClaim]:
    """Every claim of the entity's own reading."""
    return await _cached(db, "agent", entity_id, _own)


async def compact_rollups(db: AsyncSession, entity_id: UUID) -> list[AgentClaim]:
    """Claims widened to the entity's subtypes. They share studies with its own claims."""
    return await _cached(db, "agent-rollups", entity_id, _rollups)


async def smallest_reading(db: AsyncSession, entity_ids: list[UUID]) -> UUID:
    """The entity with the fewest relations: every participant's reading gives a claim the
    same numbers, and this one is the fastest to compute."""
    rows = await db.execute(
        select(RelationRoleRevision.entity_id, func.count())
        .join(RelationRevision, RelationRevision.id == RelationRoleRevision.relation_revision_id)
        .join(Relation, Relation.id == RelationRevision.relation_id)
        .where(canonical_relation_predicate(), RelationRoleRevision.entity_id.in_(entity_ids))
        .group_by(RelationRoleRevision.entity_id)
    )
    counts = {entity_id: count for entity_id, count in rows}
    return min(entity_ids, key=lambda entity_id: (counts.get(entity_id, 0), str(entity_id)))


def about_all(claims: list[AgentClaim], entity_ids: set[UUID]) -> tuple[list[AgentClaim], list[AgentClaim]]:
    """Claims where every entity is a participant, then those citing one of them otherwise
    (comparator, population). Only the first have complete numbers."""
    both, elsewhere = [], []
    for claim in claims:
        participants = {p.entity_id for p in claim.participants}
        if entity_ids <= participants:
            both.append(claim)
        elif entity_ids <= participants | {p.entity_id for p in (*claim.comparators, *claim.others)}:
            elsewhere.append(claim)
    return both, elsewhere


def ranked(claims: list[AgentClaim]) -> list[AgentClaim]:
    """Disputed first, then the best documented. Stable from one page to the next."""
    return sorted(claims, key=lambda c: (
        not c.disputed, -c.source_count,
        -(c.supporting_count + c.contradicting_count + c.neutral_count), c.claim_id,
    ))
