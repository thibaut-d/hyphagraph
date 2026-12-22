"""Synthetic comparisons. These are contract checks, never human performance data."""

import json
from uuid import uuid4

import pytest
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.schemas.workbench import Draft
from app.schemas.workbench_comparison import Alignment
from app.schemas.workbench_domain import Domain
from app.services.workbench import check_draft
from app.services.workbench_alignment import align
from app.services.workbench_comparison import WorkbenchComparison
from app.services.workbench_policy import select_members
from app.services.workbench_project import Conflict, WorkbenchProjectService
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_policy import BROAD, STRICT, policy
from tests.test_workbench_project import Run, prepare


@pytest.fixture
async def run(db_session: AsyncSession, health: Domain, referral: Draft) -> Run:
    return await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, referral
    )


def service(actor: WorkbenchProjectService) -> WorkbenchComparison:
    return WorkbenchComparison(actor.sessions, actor.actor_id)


def compare_rows(health: Domain, left: Draft, right: Draft) -> tuple[Alignment, ...]:
    pairs = [select_members(d, health, policy(uuid4(), health, d), BROAD) for d in (left, right)]
    checked = [{r.assertion.revision_id: r for r in check_draft(d, health)} for d in (left, right)]
    return align(pairs[0][1], pairs[1][1], checked[0], checked[1], "sim:comparison")


def test_changes_are_distinct_from_provenance(health: Domain, referral: Draft) -> None:
    data = referral.model_dump(mode="json")
    root, letter, form = data["assertions"]
    root.update(revision_id="sim:other", grade="B", anchor_ids=["sim:excerpt:1"])
    for step in (letter, form):
        step["applies_to"]["revision_id"] = "sim:other"
    groups = compare_rows(health, referral, Draft.model_validate(data))
    assert [g.outcome for g in groups] == ["exact"] * 3
    assert groups[0].evidence_changes == ("anchors", "grade")
    root["choices"]["operator"] = "all_of"
    letter["applies_to"]["option_ids"] = ["h:sdc"]
    groups = compare_rows(health, referral, Draft.model_validate(data))
    assert groups[0].outcome == "divergent" and "choices.operator" in groups[0].changes
    assert groups[1].outcome == "divergent" and "applies_to.option_ids" in groups[1].changes
    root["choices"]["operator"] = "any_of"
    root["exceptions"] = {"op": "condition", "concept": "h:refractory_pain"}
    assert compare_rows(health, referral, Draft.model_validate(data))[0].outcome == "partial"
    root["modality"] = "must"
    assert compare_rows(health, referral, Draft.model_validate(data))[0].outcome == "divergent"


def test_unique_partition_or_unresolved(health: Domain, referral: Draft) -> None:
    left = referral.model_dump(mode="json")
    left["assertions"][1]["applies_to"]["option_ids"].append("h:sdc")
    right = referral.model_dump(mode="json")
    row = right["assertions"][1]
    extra = {
        **row,
        "assertion_id": "sim:second",
        "revision_id": "sim:second-1",
        "applies_to": {**row["applies_to"], "option_ids": ["h:sdc"]},
    }
    right["assertions"].append(extra)
    groups = compare_rows(health, Draft.model_validate(left), Draft.model_validate(right))
    assert len(groups) == 3 and groups[1].reason == "verified_option_partition"
    assert groups[1].outcome == "exact" and len(groups[1].machine) == 2
    extra["applies_to"]["option_ids"] = ["h:specialist"]
    groups = compare_rows(health, Draft.model_validate(left), Draft.model_validate(right))
    assert groups[1].outcome == "indeterminate"
    assert len({k for g in groups for k in g.machine}) == 4


def test_unilateral_assertions(health: Domain, referral: Draft) -> None:
    left = referral.model_dump(mode="json")
    right = referral.model_dump(mode="json")
    left["assertions"].pop(2)
    right["assertions"].pop(1)
    groups = compare_rows(health, Draft.model_validate(left), Draft.model_validate(right))
    assert [a.outcome for a in groups] == ["exact", "manual_only", "machine_only"]


async def test_import_version_and_replay(run: Run) -> None:
    raw = {"schema_version": "kw.2", "submission": json.loads(run.payload())}
    submit = run.author.import_manual
    with pytest.raises(PermissionError):
        await run.worker.import_manual(run.project, "bad", expected=0)
    with pytest.raises(ValueError, match="schema version"):
        await submit(run.project, json.dumps({**raw, "schema_version": "wrong"}), expected=0)
    saved = await submit(run.project, json.dumps(raw), expected=0)
    assert saved == await submit(run.project, json.dumps(raw), expected=0)
    raw["submission"]["draft"]["assertions"][1]["kind"] = "invalid"
    with pytest.raises(ValidationError) as error:
        await submit(run.project, json.dumps(raw), expected=1)
    assert error.value.errors()[0]["loc"][:3] == ("draft", "assertions", 1)
    raw["submission"]["draft"]["assertions"][1]["kind"] = "step"
    raw["submission"]["pages"][0]["status"] = "truncated"
    with pytest.raises(Conflict, match="immutable"):
        await submit(run.project, json.dumps(raw), expected=1)


async def test_omission_requires_released_checklist(run: Run, health: Domain) -> None:
    p, review = run.project, service(run.reviewer)
    for role, arm in [(run.author, "H0"), (run.worker, "A0")]:
        raw = json.loads(run.payload(machine=arm == "A0"))
        raw["draft"]["assertions"].pop(1)
        if role is run.author:
            await run.author.save(p, "H0", json.dumps(raw), expected=0)
            await run.author.freeze(p, "H0", expected=1)
            with pytest.raises(PermissionError):
                await review.compare(p, BROAD)
        else:
            await run.worker.save(p, "A0", json.dumps(raw), expected=0)
            await run.worker.freeze(p, "A0", expected=1)
    pair = await review.reveal(p)
    await review.record(
        p,
        policy(pair.manual.freeze.snapshot_id, health, pair.manual.edition.submission.draft),
        policy(pair.machine.freeze.snapshot_id, health, pair.machine.edition.submission.draft),
        expected=0,
    )
    first = await review.compare(p, BROAD)
    assert first.checklist is None and first.alignments and len(first.alignments) == 2
    assert (await review.compare(p, STRICT)).alignments == ()
    with pytest.raises(PermissionError):
        await review.release_checklist(p)
    reference = service(run.reference)
    with pytest.raises(Conflict):
        await reference.release_checklist(p)
    await run.reference.save(p, "R", run.payload(), expected=0)
    await run.reference.freeze(p, "R", expected=1)
    assert (await review.compare(p, BROAD)) == first
    await reference.release_checklist(p)
    checked = await review.compare(p, BROAD)
    assert checked.key != first.key and checked.alignments == first.alignments
    assert checked.checklist and checked.checklist.gaps == ("sim:R18-1",)
    assert (await review.compare(p, STRICT)).checklist == checked.checklist
    await run.owner.mark_assisted(p)
    with pytest.raises(PermissionError):
        await review.compare(p, BROAD)
    assisted = await review.compare(p, BROAD, assisted_only=True)
    assert assisted.manual is None and assisted.alignments is None and assisted.checklist is None
    await run.owner.revoke(p, run.reviewer.actor_id)
    with pytest.raises(PermissionError):
        await review.compare(p, BROAD, assisted_only=True)


async def test_assisted_without_h0(run: Run, health: Domain) -> None:
    p, review = run.project, service(run.reviewer)
    await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
    seal = await run.worker.freeze(p, "A0", expected=1)
    with pytest.raises(PermissionError):
        await review.compare(p, BROAD, assisted_only=True)
    await run.owner.mark_assisted(p)
    await review.record_assisted(p, policy(seal.snapshot_id, health, run.draft), expected=0)
    result = await review.compare(p, BROAD, assisted_only=True)
    assert result.machine.snapshot_id == seal.snapshot_id and result.manual_digest is None
    assert result.mode == "assisted" and result.alignments is None and result.simulated
    with pytest.raises(PermissionError):
        await service(run.author).compare(p, BROAD, assisted_only=True)
