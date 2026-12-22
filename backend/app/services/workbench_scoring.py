"""Partition admitted findings by exact KW-02 scope and reuse claim arithmetic."""

from collections import Counter, defaultdict
from uuid import NAMESPACE_URL, UUID, uuid5

from app.schemas.relation import RelationRead
from app.schemas.workbench import Finding, Quantity
from app.schemas.workbench_policy import Contribution, Estimate, Member
from app.services.inference.claims import Claim, claim_evidence
from app.services.inference.review_overlap import Designs, source_votes
from app.services.workbench import Scope
from app.services.workbench_project import _digest


def _scope_id(scope: Scope) -> str:
    qualifiers = []
    for q in scope.qualifiers:
        data = q.model_dump(mode="json")
        if isinstance(q, Quantity):
            # Equivalent canonical decimals can still have different trailing zeroes.
            data["value"] = format(q.value.normalize(), "f") if q.value else "0"
        qualifiers.append(data)
    return "scope:" + _digest(
        [
            scope.domain_id,
            scope.version,
            scope.predicate,
            [role.model_dump(mode="json") for role in scope.roles],
            qualifiers,
            scope.details,
        ]
    )


def _identity(key: str) -> UUID:
    return uuid5(NAMESPACE_URL, "hyphagraph:workbench:" + key)


def _primary_groups(members: list[Member]) -> dict[str, str]:
    """Reports connected by a common primary study share one vote per direction."""
    links: dict[str, set[str]] = defaultdict(set)
    for member in members:
        evidence = member.evidence
        if evidence and evidence.design == "trial":
            report = "primary:" + member.documents[0]
            links[report].update("study:" + study for study in evidence.studies)
            for study in evidence.studies:
                links["study:" + study].add(report)
    groups: dict[str, str] = {}
    for key in sorted(links):
        if key in groups:
            continue
        pending = [key]
        while pending:
            node = pending.pop()
            if node not in groups:
                groups[node] = key
                pending.extend(links[node])
    return groups


def _estimate(scope: Scope, members: list[Member]) -> Estimate:
    designs: Designs = {}
    groups: dict[UUID, str] = {}
    claim = Claim(_scope_id(scope), scope.predicate, [], [], [], designs=designs)
    studies: Counter[str] = Counter()
    seen: set[tuple[str, str]] = set()
    primary = _primary_groups(members)
    covered: set[str] = set()
    incomplete = False
    for member in members:
        evidence = member.evidence
        if evidence is None or not isinstance(member.assertion, Finding):
            raise ValueError("invalid effect member")
        incomplete |= not evidence.membership_complete
        for study in evidence.studies:
            report = member.documents[0], study
            if report not in seen:
                studies[study] += 1
                seen.add(report)
            if evidence.design != "trial" and evidence.trust > 0 and evidence.confidence > 0:
                covered.add(study)

    for member in members:
        item, evidence = member.assertion, member.evidence
        assert evidence is not None and isinstance(item, Finding)
        document = member.documents[0]
        group = (
            primary["primary:" + document] if evidence.design == "trial" else "review:" + document
        )
        source = _identity(group)
        groups[source] = group
        year = evidence.year
        if evidence.design == "trial":
            # Explicit membership outranks a later report date. Use the earliest report
            # for a repeated study when applying the shared newer-study rule.
            if covered.intersection(evidence.studies):
                year = None
            if source in designs:
                previous = designs[source][1]
                year = min(previous, year) if previous and year else None
        methods = evidence.methods.model_dump(exclude_none=True) if evidence.methods else None
        design = (evidence.design, year, methods)
        if source in designs and evidence.design != "trial" and designs[source] != design:
            raise ValueError("inconsistent review metadata in one scope")
        designs[source] = design
        relation = RelationRead(
            id=_identity("revision:" + item.revision_id),
            source_id=source,
            roles=[],
            created_at=item.created_at,
            updated_at=item.created_at,
            kind=item.predicate,
            confidence=evidence.confidence,
            direction=item.direction,
            evidence_context={"statement_kind": "finding", "assertion_text": item.original_wording},
        )
        claim.evidence.append(claim_evidence(relation, {source: evidence.trust}))

    result = claim.to_inference()
    selection = claim.selection()
    assert selection is not None
    weights = claim.effective_weights()
    positions = source_votes(claim.evidence)
    repeats = Counter((e.relation.source_id, e.direction) for e in claim.evidence)
    contributions = []
    for member, e in zip(members, claim.evidence, strict=True):
        source = e.relation.source_id
        pooled = source in selection.reviews and e.weight > 0
        contributions.append(
            Contribution(
                revision_id=member.assertion.revision_id,
                vote_group=groups[source],
                direction=e.direction,
                contribution=e.contribution,
                vote_position=positions[source][1] if pooled else e.contribution,
                raw_weight=e.weight,
                effective_weight=weights[e.relation.id],
                within_group=e.within_group,
                repeated=repeats[source, e.direction] > 1,
                treatment="zero_weight"
                if e.weight == 0
                else "pooled"
                if pooled
                else "direct"
                if source in selection.counted
                else "set_aside",
            )
        )
    votes = tuple(claim.source_votes())
    first = members[0].assertion
    assert isinstance(first, Finding)
    return Estimate(
        scope_id=result.claim_id,
        outcome=first.outcome,
        source_ids=tuple(sorted({m.documents[0] for m in members})),
        study_ids=tuple(sorted(studies)),
        shared_studies=tuple(sorted(s for s, n in studies.items() if n > 1)),
        incomplete_membership=incomplete,
        score=result.score,
        denominator=sum(w for w, _ in votes),
        disagreement=result.disagreement,
        opposing_directions=bool(result.supporting_count and result.contradicting_count),
        contested_pool=result.contested,
        votes=votes,
        contributions=tuple(contributions),
    )


def estimates(members: tuple[Member, ...], scopes: dict[str, Scope]) -> tuple[Estimate, ...]:
    groups: dict[Scope, list[Member]] = defaultdict(list)
    for member in members:
        if scope := scopes.get(member.assertion.revision_id):
            groups[scope].append(member)
    return tuple(
        sorted((_estimate(s, rows) for s, rows in groups.items()), key=lambda e: e.scope_id)
    )
