"""
Claim-level inference: the unit of aggregation is a claim, not an (entity, role) pair.

A claim is "relation kind + the entities in the roles that kind requires + the
disease context + the comparator type", e.g. treats(agent=ssris, target=pain,
condition=fibromyalgia) vs placebo. Comparator types: placebo (inactive control),
active (another treatment), unspecified: "better than placebo" and "no better than
exercise" are different questions and are never averaged together.
Every relation asserting the same claim, from any source, contributes to one score:

    contribution c = +1 supports, -1 contradicts, 0 neutral (null finding)
    weight       w = source trust × relation confidence   (findings only)
    repeated identical findings of one source count once (strongest weight)
    score          = Σ w·c / Σ w        ∈ [-1, 1]   over source votes
    confidence     = 1 - exp(-Σ w)
    disagreement   = 1 - |Σ w·c| / Σ w·|c|

Background, methodology and hypothesis statements stay attached to the claim as
context but weigh 0: an introduction sentence is not evidence. The comparator
entities (control_group) are reported; only their type is part of the key.
"""
from __future__ import annotations

import hashlib
import re
from collections import OrderedDict
from dataclasses import dataclass, field
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.llm.schemas import get_missing_required_relation_roles
from app.models.source_revision import SourceRevision
from app.schemas.inference import ClaimInference, ClaimParticipant, ClaimQualifier
from app.schemas.relation import RelationRead

from .math import compute_confidence, compute_disagreement, normalize_direction

DEFAULT_SOURCE_TRUST = 0.5
DEFAULT_RELATION_CONFIDENCE = 0.5
CONTEXT_KEY_ROLES = ("condition",)
COMPARATOR_ROLES = ("control_group",)
_CONTRIBUTION = {"supports": 1.0, "contradicts": -1.0, "neutral": 0.0}


# Roles that qualify a claim without changing what is claimed.
QUALIFIER_ROLES = {
    "population", "control_group", "study_group", "dosage", "duration", "frequency",
    "severity", "location", "effect_size",
}


# Subgroup qualifiers written when a compound entity is split into its head
# ("abdominal-pain" -> pain + location abdominal; TODO-graph-consolidation.md).
# Stored as flat scope keys "subgroup.<role>.<qualifier>". On a key role they are part
# of the claim identity, so split findings are never pooled silently with the head's;
# readings of the head add them up with a breakdown. Free-text scope written at
# extraction (timeframe "3 months", outcome_measure...) stays out of the identity.
SUBGROUP_SCOPE_PREFIX = "subgroup."


def subgroup_scope_key(role_type: str, qualifier: str) -> str:
    return f"{SUBGROUP_SCOPE_PREFIX}{role_type}.{qualifier}"


def subgroup_qualifiers(relation: RelationRead) -> list[tuple[str, str, str]]:
    """(role, qualifier, value) triples from the relation's scope, normalised."""
    out = []
    for key, value in (relation.scope or {}).items():
        if not key.startswith(SUBGROUP_SCOPE_PREFIX) or value in (None, ""):
            continue
        role_type, _, qualifier = key[len(SUBGROUP_SCOPE_PREFIX):].partition(".")
        if role_type and qualifier:
            out.append((role_type, qualifier, str(value).strip().lower()))
    return sorted(out)


# Inactive controls: comparing against them asks "does it work?", not "is it better than X?".
_PLACEBO_LIKE_RE = re.compile(
    r"(^|-)(placebo|sham|vehicle|dummy|no-treatment|no-intervention|untreated|wait-?list|waiting-list)(-|$)"
)


def comparator_category(relation: RelationRead) -> str:
    """placebo (inactive control) | active (another treatment, incl. usual care) | unspecified."""
    comparators = [
        (role.entity_slug or "").lower()
        for role in relation.roles or []
        if role.role_type in COMPARATOR_ROLES
    ]
    if not comparators:
        return "unspecified"
    if all(_PLACEBO_LIKE_RE.search(slug) for slug in comparators):
        return "placebo"
    return "active"


def key_role_types(kind: str | None, present_roles: set[str]) -> set[str]:
    """Roles that identify a claim: the role groups its kind requires + the disease
    context. Kinds without a role contract (legacy or curated vocabularies) use every
    role present except pure qualifiers."""
    required = {
        role_type
        for role_group in get_missing_required_relation_roles(kind or "", [])
        for role_type in role_group
    }
    if required:
        return required | set(CONTEXT_KEY_ROLES)
    return present_roles - QUALIFIER_ROLES


def statement_kind(relation: RelationRead) -> str:
    """Relations without an extraction context (curated by hand) count as findings."""
    context = relation.evidence_context or {}
    return context.get("statement_kind") or "finding"


@dataclass(frozen=True)
class ClaimEvidence:
    """One relation's contribution to a claim."""

    relation: RelationRead
    source_trust: float
    weight: float  # 0 for context statements
    contribution: float  # +1 / 0 / -1
    direction: str
    is_finding: bool


@dataclass
class Claim:
    claim_id: str
    kind: str
    participants: list[ClaimParticipant]
    comparators: list[ClaimParticipant]
    evidence: list[ClaimEvidence]
    comparator_category: str = "unspecified"
    qualifiers: list[ClaimQualifier] = field(default_factory=list)
    # Study design, year and review quality per source (load_source_designs). When set,
    # review overlap applies (review_overlap.py): the reviews are pooled into one weighted
    # vote, primary studies after the most recent review vote on their own.
    designs: dict | None = None

    def selection(self):
        """The sources that vote (review_overlap.VoteSelection), or None without designs."""
        if self.designs is None:
            return None
        from .review_overlap import claim_designs, select_votes, source_votes

        return select_votes(source_votes(self.evidence), claim_designs(self.evidence, self.designs))

    def _set_aside(self) -> set[UUID]:
        selection = self.selection()
        if selection is None:
            return set()
        voting = {e.relation.source_id for e in self.evidence if e.is_finding and e.weight > 0}
        return voting - set(selection.counted)

    def source_votes(self) -> list[tuple[float, float]]:
        """(weight, contribution) votes, with repeated identical findings of one source
        merged.

        A source that states the same result twice (abstract results + conclusion)
        must not count twice: findings of one source with the same direction form one
        vote, weighing as the strongest of them. Different findings of one source
        (e.g. positive in adults, negative in children) keep their own votes, so a
        contradiction inside a study stays visible."""
        votes: dict[tuple[UUID, float], float] = {}
        set_aside = self._set_aside()
        for evidence in self.evidence:
            if not evidence.is_finding or evidence.weight <= 0 or evidence.relation.source_id in set_aside:
                continue
            key = (evidence.relation.source_id, evidence.contribution)
            votes[key] = max(votes.get(key, 0.0), evidence.weight)
        result = [(weight, contribution) for (_, contribution), weight in votes.items()]
        selection = self.selection()
        if selection is not None and selection.pool_vote is not None:
            result.append(selection.pool_vote[:2])
        return result

    def effective_weights(self) -> dict[UUID, float]:
        """Weight each relation actually carries in the score: its vote's weight shared
        among the identical findings that make the vote (0 for context statements)."""
        members: dict[tuple[UUID, float], list[ClaimEvidence]] = {}
        set_aside = self._set_aside()
        for evidence in self.evidence:
            if evidence.is_finding and evidence.weight > 0 and evidence.relation.source_id not in set_aside:
                members.setdefault((evidence.relation.source_id, evidence.contribution), []).append(evidence)
        weights = {evidence.relation.id: 0.0 for evidence in self.evidence}
        for items in members.values():
            share = max(e.weight for e in items) / len(items)
            for evidence in items:
                weights[evidence.relation.id] = share
        selection = self.selection()
        for source_id, share in (selection.review_shares() if selection else {}).items():
            items = [e for e in self.evidence if e.is_finding and e.weight > 0 and e.relation.source_id == source_id]
            for evidence in items:
                weights[evidence.relation.id] = share / len(items)
        return weights

    def to_inference(self) -> ClaimInference:
        findings = [e for e in self.evidence if e.is_finding]
        votes = self.source_votes()
        selection = self.selection()
        lead = selection.lead if selection else None
        lead_design = lead_year = None
        if lead and selection:
            from .review_overlap import claim_designs

            lead_design, lead_year = claim_designs(self.evidence, self.designs)[lead][:2]
        coverage = sum(weight for weight, _ in votes)
        score = sum(weight * vote for weight, vote in votes) / coverage if coverage > 0 else None
        return ClaimInference(
            claim_id=self.claim_id,
            kind=self.kind,
            participants=self.participants,
            comparators=self.comparators,
            comparator_category=self.comparator_category,
            qualifiers=self.qualifiers,
            score=max(-1.0, min(1.0, score)) if score is not None else None,
            coverage=round(coverage, 4),
            confidence=compute_confidence(coverage),
            disagreement=compute_disagreement(votes),
            finding_count=len(findings),
            context_count=len(self.evidence) - len(findings),
            source_count=len({e.relation.source_id for e in self.evidence}),
            supporting_count=sum(e.direction == "supports" for e in findings),
            contradicting_count=sum(e.direction == "contradicts" for e in findings),
            neutral_count=sum(e.direction == "neutral" for e in findings),
            relation_ids=[e.relation.id for e in self.evidence],
            counted_studies=len(selection.votes()) if selection else 0,
            review_count=len(selection.reviews) if selection else 0,
            reviews_agreeing=len(selection.reviews_agreeing) if selection else 0,
            reviews_disagreeing=len(selection.reviews_disagreeing) if selection else 0,
            lead_source_id=lead,
            lead_design=lead_design,
            lead_year=lead_year,
            set_aside_agreeing=len(selection.agreeing) if selection else 0,
            set_aside_disagreeing=len(selection.disagreeing) if selection else 0,
            contested=bool(selection and selection.contested),
        )


def _key_roles(relation: RelationRead) -> set[str]:
    return key_role_types(relation.kind, {role.role_type for role in relation.roles or []})


def _claim_identity(relation: RelationRead) -> tuple[str, tuple] | None:
    keys = _key_roles(relation)
    core = sorted(
        (role.role_type, str(role.entity_id))
        for role in relation.roles or []
        if role.role_type in keys
    )
    if not core:
        return None
    identity: tuple = (relation.kind, tuple(core), comparator_category(relation))
    subgroups = tuple(q for q in subgroup_qualifiers(relation) if q[0] in keys)
    if subgroups:  # appended only when present, so existing claim ids do not change
        identity = identity + (subgroups,)
    digest = hashlib.sha1(repr(identity).encode()).hexdigest()[:16]
    return digest, identity


def group_claims(
    relations: list[RelationRead], source_trust: dict[UUID, float], designs: dict | None = None,
) -> list[Claim]:
    """Group relations by claim, in order of first appearance. designs (source id ->
    (study design, year)) turns on the review-overlap rule."""
    claims: "OrderedDict[str, Claim]" = OrderedDict()
    for relation in relations:
        identity = _claim_identity(relation)
        if identity is None:
            continue
        claim_id, _ = identity
        keys = _key_roles(relation)
        claim = claims.get(claim_id)
        if claim is None:
            participants = [
                ClaimParticipant(role_type=r.role_type, entity_id=r.entity_id, entity_slug=r.entity_slug)
                for r in sorted(relation.roles or [], key=lambda r: (r.role_type, str(r.entity_id)))
                if r.role_type in keys
            ]
            claim = claims[claim_id] = Claim(
                claim_id, relation.kind, participants, [], [], comparator_category(relation),
                [
                    ClaimQualifier(role_type=role, key=qualifier, value=value)
                    for role, qualifier, value in subgroup_qualifiers(relation)
                    if role in keys
                ],
                designs,
            )
        for role in relation.roles or []:
            if role.role_type in COMPARATOR_ROLES and all(c.entity_id != role.entity_id for c in claim.comparators):
                claim.comparators.append(
                    ClaimParticipant(role_type=role.role_type, entity_id=role.entity_id, entity_slug=role.entity_slug)
                )

        direction = normalize_direction(relation.direction)
        is_finding = statement_kind(relation) == "finding"
        trust = source_trust.get(relation.source_id, DEFAULT_SOURCE_TRUST)
        confidence = relation.confidence if relation.confidence is not None else DEFAULT_RELATION_CONFIDENCE
        claim.evidence.append(
            ClaimEvidence(
                relation=relation,
                source_trust=trust,
                weight=trust * confidence if is_finding else 0.0,
                contribution=_CONTRIBUTION[direction],
                direction=direction,
                is_finding=is_finding,
            )
        )
    return list(claims.values())


def compute_claim_inferences(
    relations: list[RelationRead], source_trust: dict[UUID, float], designs: dict | None = None,
) -> list[ClaimInference]:
    """Claim inferences ordered by evidence weight (most supported claims first)."""
    inferences = [claim.to_inference() for claim in group_claims(relations, source_trust, designs)]
    return sorted(inferences, key=lambda c: (c.coverage, c.finding_count, c.source_count), reverse=True)


async def load_source_trust(db: AsyncSession, source_ids: set[UUID]) -> dict[UUID, float]:
    """Source trust: the curated trust level when set, else the one computed at import."""
    if not source_ids:
        return {}
    rows = await db.execute(
        select(
            SourceRevision.source_id,
            SourceRevision.trust_level,
            SourceRevision.calculated_trust_level,
        ).where(SourceRevision.source_id.in_(source_ids), SourceRevision.is_current.is_(True))
    )
    trust: dict[UUID, float] = {}
    for source_id, curated, calculated in rows.all():
        value = curated if curated is not None else calculated
        if value is not None:
            trust[source_id] = value
    return trust


async def load_source_designs(db: AsyncSession, source_ids: set[UUID]) -> dict[UUID, tuple]:
    """Source study design (app/utils/study_design.py), publication year and review quality
    (scripts/extract_review_quality.py, None when not read)."""
    if not source_ids:
        return {}
    rows = await db.execute(
        select(SourceRevision.source_id, SourceRevision.source_metadata, SourceRevision.year)
        .where(SourceRevision.source_id.in_(source_ids), SourceRevision.is_current.is_(True))
    )
    return {
        source_id: ((metadata or {}).get("study_design"), year, (metadata or {}).get("review_quality"))
        for source_id, metadata, year in rows.all()
    }
