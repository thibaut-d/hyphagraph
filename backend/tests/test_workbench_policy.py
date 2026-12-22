"""Simulated evidence only. No guideline, patient or provider is consulted."""

from uuid import UUID, uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.schemas.workbench import Draft, Guidance
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_policy import (
    Assessment,
    Authority,
    Evidence,
    PolicyInput,
    ReadingArm,
    ReviewMethods,
    Rules,
)
from app.services.workbench_policy import select_members
from app.services.workbench_project import Conflict
from app.services.workbench_reading import WorkbenchReading
from app.services.workbench_scoring import estimates
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_project import Run, prepare

BROAD = "sim:allEvidence"
STRICT = "sim:approvedOnly"
ROOT = "sim:R17-1"
DOC = "sim:document:1"


def rules(domain: Domain) -> Rules:
    return Rules(
        version="pilot.2",
        domain_id=domain.id,
        domain_version=domain.version,
        broad_scope=BROAD,
        strict_scope=STRICT,
        authorities=(
            Authority(
                issuer="Synthetic test corpus",
                jurisdiction="unknown",
                grades=("A", "B"),
                exception_grades=("AE",),
            ),
        ),
        accepted_certainty=("moderate", "high"),
        minimum_studies=2,
    )


def assessment(key: str, evidence: Evidence | None = None) -> Assessment:
    return Assessment(
        revision_id=key,
        reason="Simulated review",
        status="current",
        verified=True,
        context_matched=True,
        approved=True,
        evidence=evidence,
    )


def policy(snapshot: UUID, domain: Domain, draft: Draft) -> PolicyInput:
    return PolicyInput(
        snapshot_id=snapshot,
        rules=rules(domain),
        assessments=tuple(assessment(i.revision_id) for i in draft.assertions),
    )


def reader(run: Run) -> WorkbenchReading:
    return WorkbenchReading(run.reviewer.sessions, run.reviewer.actor_id)


def trial(study: str, weight: float) -> Evidence:
    return Evidence(
        design="trial",
        year=2026,
        trust=weight,
        confidence=1,
        studies=(study,),
        membership_complete=True,
    )


def synthesis(*studies: str) -> Evidence:
    return Evidence(
        design="meta_analysis",
        year=2025,
        trust=1,
        confidence=1,
        studies=studies,
        membership_complete=True,
        certainty="high",
        guidance=ROOT,
        methods=ReviewMethods(systematic_search=True),
        methods_approved=True,
    )


def corpus(
    health: Domain,
    referral: Draft,
    *findings: tuple[str, str, str, Evidence],
) -> tuple[Domain, Draft, PolicyInput]:
    data = health.model_dump(mode="json")
    data["concepts"].extend({"id": "sim:" + name, "label": name} for name in ("pain", "sleep"))
    data["predicates"].append(
        {
            "kind": "finding",
            "id": "sim:effect",
            "label": "Effect",
            "roles": [{"role": "h:subject", "allowed": ["h:physician"]}],
            "outcomes": [
                {"concept": "sim:" + name, "unit": "sim:point"} for name in ("pain", "sleep")
            ],
        }
    )
    domain = Domain.model_validate(data)
    payload = referral.model_dump(mode="json")
    payload["assertions"][0]["grade"] = "A"
    decisions = list(policy(uuid4(), domain, referral).assessments)
    docs = {DOC: "sim:excerpt:0"}
    for index, (document, direction, outcome, evidence) in enumerate(findings):
        if document not in docs:
            docs[document] = f"sim:extra-{index}"
            payload["documents"].append({**payload["documents"][0], "revision_id": document})
            payload["anchors"].append(
                {
                    **payload["anchors"][0],
                    "id": docs[document],
                    "document_revision_id": document,
                }
            )
        key = f"sim:f{index}"
        payload["assertions"].append(
            {
                "kind": "finding",
                "assertion_id": key + "-a",
                "revision_id": key,
                "direction": direction,
                "anchor_ids": [docs[document]],
                "predicate": "sim:effect",
                "unit": "sim:point",
                "roles": [{"role": "h:subject", "concept": "h:physician"}],
                "outcome": "sim:" + outcome,
                "origin": "extracted",
                "original_wording": payload["anchors"][0]["location"]["excerpt"],
                "creator_id": "sim:worker",
                "created_at": "2026-01-02T00:00:00Z",
            }
        )
        decisions.append(assessment(key, evidence))
    return (
        domain,
        Draft.model_validate(payload),
        PolicyInput(
            snapshot_id=uuid4(),
            rules=rules(domain),
            assessments=tuple(decisions),
        ),
    )


def test_study_dedup_opposition_and_replay(health: Domain, referral: Draft) -> None:
    domain, draft, inputs = corpus(
        health,
        referral,
        ("sim:report-1", "supports", "pain", trial("study:a", 0.8)),
        ("sim:report-2", "supports", "pain", trial("study:a", 0.6)),
        ("sim:report-3", "contradicts", "pain", trial("study:b", 0.4)),
    )
    _, members, scopes = select_members(draft, domain, inputs, BROAD)
    [result] = estimates(members, scopes)
    assert len(result.source_ids) == 3 and result.study_ids == ("study:a", "study:b")
    assert result.shared_studies == ("study:a",)
    assert result.score == pytest.approx(1 / 3) and result.denominator == pytest.approx(1.2)
    assert result.disagreement > 0 and result.opposing_directions
    assert [c.effective_weight for c in result.contributions] == [0.4, 0.4, 0.4]
    assert [c.repeated for c in result.contributions] == [True, True, False]
    assert estimates(members, scopes) == (result,)
    decisions, strict, scopes = select_members(draft, domain, inputs, STRICT)
    assert sum(d.reason == "individual_finding" for d in decisions) == 3
    assert estimates(strict, scopes) == ()


def test_overlap_and_competing_review_positions(health: Domain, referral: Draft) -> None:
    domain, draft, inputs = corpus(
        health,
        referral,
        ("sim:r1", "supports", "pain", synthesis("s:a", "s:b")),
        ("sim:r2", "contradicts", "pain", synthesis("s:b", "s:c")),
        (
            "sim:r3",
            "supports",
            "pain",
            synthesis("s:d").model_copy(update={"membership_complete": False}),
        ),
        ("sim:later", "supports", "pain", trial("s:a", 1)),
    )
    decisions, members, scopes = select_members(draft, domain, inputs, STRICT)
    [result] = estimates(members, scopes)
    assert result.score == 0 and result.contested_pool and result.opposing_directions
    assert result.study_ids == ("s:a", "s:b", "s:c") and result.shared_studies == ("s:b",)
    assert len(result.votes) == 1 and result.denominator == 1
    assert [c.effective_weight for c in result.contributions] == [0.5, 0.5]
    assert {d.reason for d in decisions} >= {"unresolved_overlap", "individual_finding"}
    _, members, scopes = select_members(draft, domain, inputs, BROAD)
    [broad] = estimates(members, scopes)
    assert broad.incomplete_membership and len(broad.votes) == 1
    assert broad.contributions[-1].treatment == "set_aside"


@pytest.mark.parametrize(
    ("changes", "reason"),
    [
        ({"certainty": None}, "missing_outcome_certainty"),
        ({"certainty": "low"}, "insufficient_outcome_certainty"),
        ({"guidance": None}, "missing_guidance_link"),
        ({"methods_approved": False}, "unconfirmed_methods"),
        ({"studies": ("study:1",)}, "insufficient_independent_studies"),
    ],
)
def test_one_review_different_outcomes(
    health: Domain, referral: Draft, changes: dict[str, object], reason: str
) -> None:
    report = synthesis("study:1", "study:2")
    domain, draft, inputs = corpus(
        health,
        referral,
        (DOC, "neutral", "pain", report),
        (DOC, "supports", "sleep", report.model_copy(update=changes)),
    )
    decisions, members, scopes = select_members(draft, domain, inputs, STRICT)
    assert decisions[-1].reason == reason
    [result] = estimates(members, scopes)
    assert result.outcome == "sim:pain" and result.score == 0 and not result.opposing_directions
    _, members, scopes = select_members(draft, domain, inputs, BROAD)
    assert len({r.scope_id for r in estimates(members, scopes)}) == 2


def test_grade_exception_does_not_upgrade_grade(health: Domain, referral: Draft) -> None:
    payload = referral.model_dump(mode="json")
    payload["assertions"][0]["grade"] = "AE"
    draft = Draft.model_validate(payload)
    inputs = policy(uuid4(), health, draft)
    decisions, members, _ = select_members(draft, health, inputs, STRICT)
    assert not members and decisions[0].reason == "grade_not_admitted"
    root, *steps = inputs.assessments
    approved = root.model_copy(update={"exception_authorization": "sim:committee"})
    allowed = inputs.model_copy(update={"assessments": (approved, *steps)})
    _, members, _ = select_members(draft, health, allowed, STRICT)
    assert len(members) == 3 and members[0].admission == "authorized_grade_exception"
    assert isinstance(members[0].assertion, Guidance) and members[0].assertion.grade == "AE"
    blocked = approved.model_copy(update={"critical_conflict": True})
    decisions, members, _ = select_members(
        draft, health, inputs.model_copy(update={"assessments": (blocked, *steps)}), STRICT
    )
    assert not members and decisions[0].reason == "critical_conflict"
    assert decisions[1].blocked_by == (ROOT,)


async def test_withdrawal_cache_and_history(
    db_session: AsyncSession,
    health: Domain,
    referral: Draft,
) -> None:
    domain, draft, policy_data = corpus(
        health,
        referral,
        (DOC, "supports", "pain", synthesis("s:a", "s:b")),
        (DOC, "contradicts", "pain", trial("s:t", 1)),
    )
    # A separate documented restriction is essential to the recommendation.
    data = draft.model_dump(mode="json")
    data["assertions"][0]["exceptions"] = {"op": "reference", "revision_id": "sim:restriction"}
    restriction = {
        **data["assertions"][0],
        "revision_id": "sim:restriction",
        "assertion_id": "sim:limit",
        "exceptions": {"op": "state", "value": "inapplicable"},
        "polarity": "negative",
    }
    data["assertions"].append(restriction)
    draft = Draft.model_validate(data)
    run = await prepare(async_sessionmaker(db_session.bind, expire_on_commit=False), domain, draft)
    project = run.project
    service = reader(run)
    with pytest.raises(PermissionError):
        await service.read_evidence(project, "H0", BROAD)
    await run.author.save(project, "H0", run.payload(), expected=0)
    await run.worker.save(project, "A0", run.payload(machine=True), expected=0)
    h0 = await run.author.freeze(project, "H0", expected=1)
    a0 = await run.worker.freeze(project, "A0", expected=1)
    decision = assessment("sim:restriction")

    def pair(decision: Assessment) -> tuple[PolicyInput, PolicyInput]:
        return tuple_for_pair(policy_data, h0.snapshot_id, a0.snapshot_id, decision)

    with pytest.raises(Conflict, match="foreign"):
        await service.record(project, *reversed(pair(decision)), expected=0)
    assert await service.record(project, *pair(decision), expected=0) == 1
    broad = await service.read_evidence(project, "A0", BROAD)
    assert len(broad.projection.estimates[0].votes) == 2
    strict = await service.read_evidence(project, "A0", STRICT)
    assert (
        strict.projection.estimates[0].score == 1 and strict.projection.key != broad.projection.key
    )
    assert await service.read_evidence(project, "A0", STRICT) is strict
    assert (
        await service.read_evidence(project, "H0", STRICT)
    ).projection.key != strict.projection.key
    with pytest.raises(Conflict):
        await service.export(project, "A0", STRICT, expected_key=broad.projection.key)
    compact = await service.export(project, "A0", STRICT, expected_key=strict.projection.key)
    assert "sim:f1" not in compact.model_dump_json() and "s:t" not in compact.model_dump_json()
    assert any(d.revision_id == "sim:f1" for d in strict.decisions)

    other = reader(run)
    withdrawn = decision.model_copy(update={"status": "withdrawn", "reason": "simulated notice"})
    assert await other.record(project, *pair(withdrawn), expected=1) == 2
    empty = await service.read_evidence(project, "A0", STRICT)
    assert not empty.projection.members and not empty.projection.estimates
    assert next(d for d in empty.decisions if d.revision_id == ROOT).blocked_by == (
        "sim:restriction",
    )
    with pytest.raises(Conflict):
        await service.export(project, "A0", STRICT, expected_key=compact.key)
    old = await service.read_evidence(project, "A0", STRICT, number=1)
    assert old.warning == "superseded" and old.projection == strict.projection
    assert old.decisions == strict.decisions and old.inputs == strict.inputs
    with pytest.raises(Conflict):
        await service.record(project, *pair(decision), expected=1)
    with pytest.raises(Conflict, match="retired"):
        await service.record(project, *pair(decision), expected=2)
    await run.owner.revoke(project, run.reviewer.actor_id)
    with pytest.raises(PermissionError):
        await service.export(project, "A0", STRICT, expected_key=empty.projection.key)
    with pytest.raises(PermissionError):
        await service.read_evidence(project, "A0", STRICT, number=1)


def tuple_for_pair(
    base: PolicyInput, manual: UUID, machine: UUID, decision: Assessment
) -> tuple[PolicyInput, PolicyInput]:
    first = base.model_copy(
        update={"assessments": (*base.assessments, decision), "snapshot_id": manual}
    )
    return first, first.model_copy(update={"snapshot_id": machine})


async def test_policy_change_and_document_withdrawal(
    db_session: AsyncSession,
    health: Domain,
    referral: Draft,
) -> None:
    run = await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, referral
    )
    p = run.project
    await run.author.save(p, "H0", run.payload(), expected=0)
    await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
    manual = policy((await run.author.freeze(p, "H0", expected=1)).snapshot_id, health, referral)
    machine = policy((await run.worker.freeze(p, "A0", expected=1)).snapshot_id, health, referral)
    service = reader(run)
    await service.record(p, manual, machine, expected=0)
    before = await service.read_evidence(p, "A0", BROAD)
    changed = manual.rules.model_copy(update={"minimum_studies": 3})
    with pytest.raises(Conflict, match="new version"):
        await service.record(
            p,
            manual.model_copy(update={"rules": changed}),
            machine.model_copy(update={"rules": changed}),
            expected=1,
        )
    updated = changed.model_copy(update={"version": "pilot.3"})
    left = manual.model_copy(update={"rules": updated})
    right = machine.model_copy(update={"rules": updated})
    await service.record(p, left, right, expected=1)
    with pytest.raises(Conflict, match="stale"):
        await service.export(p, "A0", BROAD, expected_key=before.projection.key)
    withdrawn = {"withdrawn_documents": (DOC,)}
    with pytest.raises(Conflict, match="same policy"):
        await service.record(p, left.model_copy(update=withdrawn), right, expected=2)
    assert (
        await service.record(
            p, left.model_copy(update=withdrawn), right.model_copy(update=withdrawn), expected=2
        )
        == 3
    )
    arms: tuple[ReadingArm, ...] = ("H0", "A0")
    for arm in arms:
        result = await service.read_evidence(p, arm, BROAD)
        assert not result.projection.members
        assert all(d.reason == "withdrawn_document" for d in result.decisions)
    with pytest.raises(Conflict, match="reversed"):
        await service.record(p, left, right, expected=3)


def test_same_report_one_vote_per_direction(health: Domain, referral: Draft) -> None:
    domain, draft, inputs = corpus(
        health,
        referral,
        (DOC, "supports", "pain", trial("study:a", 0.8)),
        (DOC, "supports", "pain", trial("study:b", 0.6)),
        ("sim:report", "contradicts", "pain", trial("study:a", 0.4)),
    )
    _, members, scopes = select_members(draft, domain, inputs, BROAD)
    [result] = estimates(members, scopes)
    assert len(result.votes) == 2 and result.score == pytest.approx(1 / 3)
    assert len({c.vote_group for c in result.contributions}) == 1
    assert result.study_ids == ("study:a", "study:b")


def test_unsupported_direction_and_unassessed_input(health: Domain, referral: Draft) -> None:
    domain, draft, inputs = corpus(health, referral, (DOC, "mixed", "pain", trial("s:t", 1)))
    _, members, scopes = select_members(draft, domain, inputs, BROAD)
    assert len(members) == 4 and not estimates(members, scopes)
    missing = inputs.model_copy(update={"assessments": ()})
    decisions, members, _ = select_members(draft, domain, missing, BROAD)
    assert not members and all(d.reason == "missing_assessment" for d in decisions)
    with pytest.raises(ValueError, match="unknown evidence scope"):
        select_members(draft, domain, inputs, "sim:researcher")
