"""
Reading treatment findings by outcome domain (TODO-outcome-domains.md, DOM-3).

A "treats" relation whose single outcome (target role) is linked to a domain as aspect
or instrument is rewritten with the domain in place of the outcome, then grouped like
any claim (kind, agent, condition context, comparator category). Rules:
- one study = one vote per domain claim: its findings in the domain, with distinct
  directions averaged (+1 and 0 -> 0.5; +1 and -1 -> 0, "mixed");
- comparator categories stay apart (part of the claim identity);
- a subdomain (depression) is read in its top domain (emotional_function), shown in
  the breakdown;
- composites (links of type "covers") are never counted: their own claims are listed
  apart with the domains they cover.
"""
from __future__ import annotations

import hashlib
import uuid
from dataclasses import replace
from uuid import UUID

from app.schemas.inference import ClaimBreakdownItem, ClaimQualifier, CompositeClaim, DomainClaim
from app.schemas.relation import RelationRead
from app.services.outcome_domain_service import COUNTED, domain_path, load_grid

from .claims import Claim, group_claims
from .math import compute_confidence, compute_disagreement

_NAMESPACE = uuid.UUID("6f0c9a52-3d1e-4c55-9a8e-0b6d6c2f7e11")
OUTCOME_ROLE = "target"


def domain_entity_id(key: str) -> UUID:
    """Stable stand-in id for a domain in rewritten relations."""
    return uuid.uuid5(_NAMESPACE, f"outcome-domain:{key}")


def domain_claim_id(claim_id: str) -> str:
    return hashlib.sha1(f"domain:{claim_id}".encode()).hexdigest()[:16]


def _classify(relation: RelationRead, links: dict[UUID, list]):
    """('domain', top key, link row) | ('composite', covers, None) | None."""
    if relation.kind != "treats":
        return None
    outcomes = [r for r in relation.roles or [] if r.role_type == OUTCOME_ROLE]
    if len(outcomes) != 1:
        return None
    rows = links.get(outcomes[0].entity_id) or []
    counted = [row for row in rows if row.link_type in COUNTED]
    if len(counted) == 1:
        return "domain", domain_path(counted[0].domain_key)[-1], counted[0]
    covers = sorted(row.domain_key for row in rows if row.link_type == "covers")
    if len(covers) >= 2:
        return "composite", covers, None
    return None


def study_votes(evidence) -> list[tuple[float, float, bool]]:
    """(weight, contribution, mixed) per source: one vote per study."""
    by_source: dict[UUID, tuple[float, set[float]]] = {}
    for e in evidence:
        if not e.is_finding or e.weight <= 0:
            continue
        weight, signs = by_source.get(e.relation.source_id, (0.0, set()))
        by_source[e.relation.source_id] = (max(weight, e.weight), signs | {e.contribution})
    return [
        (weight, sum(signs) / len(signs), len(signs) > 1)
        for weight, signs in by_source.values()
    ]


def build_domain_reading(
    relations: list[RelationRead],
    links: dict[UUID, list],
    source_trust: dict[UUID, float],
    slugs: dict[UUID, str],
) -> tuple[list[DomainClaim], list[CompositeClaim]]:
    grid = load_grid()
    rewritten, originals, parts = [], {}, {}
    composite_relations, covers_of = [], {}
    for relation in relations:
        if relation.id in originals:
            continue
        found = _classify(relation, links)
        if found is None:
            continue
        if found[0] == "composite":
            composite_relations.append(relation)
            covers_of[relation.id] = found[1]
            continue
        _, top, row = found
        outcome = next(r for r in relation.roles if r.role_type == OUTCOME_ROLE)
        originals[relation.id] = relation
        parts[relation.id] = (row.link_type, outcome.entity_id, row.domain_key)
        roles = [
            r.model_copy(update={"entity_id": domain_entity_id(top), "entity_slug": f"domain:{top}"})
            if r is outcome else r
            for r in relation.roles
        ]
        rewritten.append((top, relation.model_copy(update={"roles": roles})))

    domains: list[DomainClaim] = []
    for top in sorted({t for t, _ in rewritten}):
        group = [r for t, r in rewritten if t == top]
        for claim in group_claims(group, source_trust):
            claim.evidence = [replace(e, relation=originals[e.relation.id]) for e in claim.evidence]
            domains.append(_domain_claim(top, grid[top].labels, claim, parts, slugs))

    composites = []
    for claim in group_claims(composite_relations, source_trust):
        covers = covers_of[claim.evidence[0].relation.id]
        composites.append(CompositeClaim(claim=claim.to_inference(), covers=covers))

    domains.sort(key=lambda c: (c.coverage, c.source_count), reverse=True)
    composites.sort(key=lambda c: (c.claim.coverage, c.claim.source_count), reverse=True)
    return domains, composites


def _domain_claim(top: str, labels: dict, claim: Claim, parts: dict, slugs: dict[UUID, str]) -> DomainClaim:
    votes = study_votes(claim.evidence)
    coverage = sum(w for w, _, _ in votes)
    score = sum(w * c for w, c, _ in votes) / coverage if coverage > 0 else None
    by_part: dict[tuple, list] = {}
    for e in claim.evidence:
        by_part.setdefault(parts[e.relation.id], []).append(e)
    breakdown = []
    for (link_type, entity_id, domain_key), evidence in by_part.items():
        part = Claim(claim.claim_id, claim.kind, claim.participants, claim.comparators, evidence,
                     claim.comparator_category).to_inference()
        breakdown.append(ClaimBreakdownItem(
            component=link_type, entity_id=entity_id, entity_slug=slugs.get(entity_id),
            qualifiers=[ClaimQualifier(role_type=OUTCOME_ROLE, key="domain", value=domain_key)] if domain_key != top else [],
            score=part.score, finding_count=part.finding_count, source_count=part.source_count,
            supporting_count=part.supporting_count, contradicting_count=part.contradicting_count,
            neutral_count=part.neutral_count,
        ))
    breakdown.sort(key=lambda b: (-b.source_count, -b.finding_count, b.entity_slug or ""))
    findings = [e for e in claim.evidence if e.is_finding]
    return DomainClaim(
        claim_id=domain_claim_id(claim.claim_id),
        domain_key=top,
        domain_labels=labels,
        kind=claim.kind,
        participants=[p for p in claim.participants if p.role_type != OUTCOME_ROLE],
        comparators=claim.comparators,
        comparator_category=claim.comparator_category,
        score=max(-1.0, min(1.0, score)) if score is not None else None,
        coverage=round(coverage, 4),
        confidence=compute_confidence(coverage),
        disagreement=compute_disagreement([(w, c) for w, c, _ in votes]),
        finding_count=len(findings),
        source_count=len({e.relation.source_id for e in claim.evidence}),
        supporting_studies=sum(1 for _, c, m in votes if not m and c > 0),
        contradicting_studies=sum(1 for _, c, m in votes if not m and c < 0),
        neutral_studies=sum(1 for _, c, m in votes if not m and c == 0),
        mixed_studies=sum(1 for _, _, m in votes if m),
        breakdown=breakdown,
        relation_ids=[e.relation.id for e in claim.evidence],
    )
