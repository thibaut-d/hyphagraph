"""
Roll-up claims: an entity read together with its subtypes and subgroups
(TODO-graph-consolidation.md, phase 3; decision GC-0d "sum with breakdown").

Reading entity E, a relation joins E's roll-up when, in a key role:
- a descendant D of E (is-a hierarchy) stands where E would: D is replaced by E
  (component "subtype" D);
- E itself carries subgroup qualifiers (scope subgroup.<role>.<key>, from a split
  compound): the qualifiers of that role are dropped (component "subgroup");
- E stands plainly: component "direct".
The rewritten relations are grouped like any claim (claims.py); each roll-up claim
lists its parts with their own score, so a subtype's contradictions stay visible.

Roll-ups only exist where they add something: at least two parts, or a subtype part
(a lone subgroup part is already one of E's own claims). They are returned apart from
E's own claims, which are unchanged: nothing is counted twice in one list.
"""
from __future__ import annotations

import hashlib
from dataclasses import replace
from uuid import UUID

from app.schemas.inference import ClaimBreakdownItem, ClaimInference, ClaimQualifier
from app.schemas.relation import RelationRead

from .claims import SUBGROUP_SCOPE_PREFIX, Claim, _key_roles, group_claims, subgroup_qualifiers

Component = tuple[str, UUID, tuple]  # (kind, entity id, qualifiers (role, key, value))


def rollup_claim_id(claim_id: str) -> str:
    """Distinct from the direct claim with the same participants."""
    return hashlib.sha1(f"rollup:{claim_id}".encode()).hexdigest()[:16]


def _rewrite(relation: RelationRead, entity_id: UUID, descendants: set[UUID]) -> tuple[RelationRead, Component] | None:
    keys = _key_roles(relation)
    roles = relation.roles or []
    standing = [r for r in roles if r.role_type in keys and (r.entity_id == entity_id or r.entity_id in descendants)]
    if len(standing) != 1:
        return None  # not about E in a key role, or ambiguous (E and a subtype both present)
    role = standing[0]
    if any(r.entity_id == entity_id and r.role_type == role.role_type and r is not role for r in roles):
        return None
    qualifiers = tuple(q for q in subgroup_qualifiers(relation) if q[0] == role.role_type)
    if role.entity_id == entity_id:
        component: Component = ("subgroup" if qualifiers else "direct", entity_id, qualifiers)
    else:
        component = ("subtype", role.entity_id, qualifiers)
    if component[0] == "direct":
        return relation, component
    dropped = {f"{SUBGROUP_SCOPE_PREFIX}{r}.{k}" for r, k, _ in qualifiers}
    scope = {k: v for k, v in (relation.scope or {}).items() if k not in dropped} or None
    new_roles = [
        r.model_copy(update={"entity_id": entity_id, "entity_slug": None}) if r is role else r for r in roles
    ]
    return relation.model_copy(update={"roles": new_roles, "scope": scope}), component


def group_rollup_claims(
    relations: list[RelationRead],
    entity_id: UUID,
    descendants: set[UUID],
    source_trust: dict[UUID, float],
    designs: dict | None = None,
) -> list[tuple[Claim, dict[Component, list]]]:
    """Roll-up claims (with roll-up ids) and their parts. Evidence keeps the original
    relations, so explanations show what each source actually said."""
    rewritten: list[RelationRead] = []
    originals: dict[UUID, RelationRead] = {}
    components: dict[UUID, Component] = {}
    for relation in relations:
        if relation.id in originals:
            continue
        result = _rewrite(relation, entity_id, descendants)
        if result is None:
            continue
        originals[relation.id] = relation
        rewritten.append(result[0])
        components[relation.id] = result[1]

    out = []
    for claim in group_claims(rewritten, source_trust, designs):
        claim.evidence = [replace(e, relation=originals[e.relation.id]) for e in claim.evidence]
        parts: dict[Component, list] = {}
        for evidence in claim.evidence:
            parts.setdefault(components[evidence.relation.id], []).append(evidence)
        if len(parts) < 2 and all(component[0] != "subtype" for component in parts):
            continue
        claim.claim_id = rollup_claim_id(claim.claim_id)
        out.append((claim, parts))
    return out


def build_rollup_claims(
    relations: list[RelationRead],
    entity_id: UUID,
    descendants: set[UUID],
    source_trust: dict[UUID, float],
    slugs: dict[UUID, str],
    designs: dict | None = None,
) -> list[ClaimInference]:
    out = []
    for claim, parts in group_rollup_claims(relations, entity_id, descendants, source_trust, designs):
        for participant in claim.participants:
            if participant.entity_id == entity_id:
                participant.entity_slug = slugs.get(entity_id)
        inference = claim.to_inference()
        inference.breakdown = sorted(
            (_part(component, evidence, claim, slugs) for component, evidence in parts.items()),
            key=lambda item: (item.component != "direct", -item.finding_count, item.entity_slug or ""),
        )
        out.append(inference)
    return sorted(out, key=lambda c: (c.coverage, c.finding_count, c.source_count), reverse=True)


def _part(component: Component, evidence: list, claim: Claim, slugs: dict[UUID, str]) -> ClaimBreakdownItem:
    kind, part_entity, qualifiers = component
    part = Claim(claim.claim_id, claim.kind, claim.participants, claim.comparators, evidence, claim.comparator_category,
                 designs=claim.designs)
    inference = part.to_inference()
    return ClaimBreakdownItem(
        component=kind,
        entity_id=part_entity,
        entity_slug=slugs.get(part_entity),
        qualifiers=[ClaimQualifier(role_type=r, key=k, value=v) for r, k, v in qualifiers],
        score=inference.score,
        finding_count=inference.finding_count,
        source_count=inference.source_count,
        supporting_count=inference.supporting_count,
        contradicting_count=inference.contradicting_count,
        neutral_count=inference.neutral_count,
    )
