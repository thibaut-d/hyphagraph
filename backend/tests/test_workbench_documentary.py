"""Synthetic KW-14 tests. No patient responses, scores, OCR or external calls."""

import json
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_extraction import Outcome
from app.schemas.workbench_project import Manifest
from app.schemas.workbench_review import Command, Correspondence
from app.services.workbench_documentary import WorkbenchDocuments
from app.services.workbench_project import Conflict
from app.services.workbench_proposals import assess, build_request
from app.services.workbench_review import WorkbenchReview
from tests.test_workbench_contracts import (
    experiment,
    observation,
    quantity,
    revision,
    sample,
    vocabulary,
)
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_extraction import SETTINGS, proposals
from tests.test_workbench_policy import BROAD, STRICT, policy
from tests.test_workbench_project import Run, prepare


async def reviewed(session: AsyncSession, domain: Domain, draft: Draft) -> Run:
    run = await prepare(async_sessionmaker(session.bind, expire_on_commit=False), domain, draft)
    p = run.project
    await run.author.save(p, "H0", run.payload(), expected=0)
    await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
    h = await run.author.freeze(p, "H0", expected=1)
    a = await run.worker.freeze(p, "A0", expected=1)
    reader = WorkbenchDocuments(run.reviewer.sessions, run.reviewer.actor_id)
    await reader.record(
        p, policy(h.snapshot_id, domain, draft), policy(a.snapshot_id, domain, draft), expected=0
    )
    return run


async def test_specification_sequence_and_optional_extracts(db_session: AsyncSession) -> None:
    domain = Domain.model_validate(
        {
            "id": "domain:inspection",
            "version": "demo.1",
            "concepts": vocabulary("p:operator", "p:ready", "p:length"),
            "predicates": [
                {
                    "kind": kind,
                    "id": "p:" + name,
                    "label": name,
                    "roles": [{"role": "p:actor", "allowed": ["p:operator"]}],
                }
                for name, kind in [
                    ("scale", "instrument"),
                    ("band", "score"),
                    ("sequence", "rule"),
                    ("inspect", "step"),
                    ("record", "step"),
                ]
            ],
        }
    )
    text = "When ready inspect then record. Length bands start at 4 mm. Incomplete readings are skipped."

    def base(name: str, kind: str) -> dict[str, object]:
        return {
            **revision(name, text),
            "kind": kind,
            "predicate": "p:" + name,
            "roles": [{"role": "p:actor", "concept": "p:operator"}],
        }

    specs = [
        {
            **base(name, kind),
            "version": "2026",
            "inputs": ["p:length"],
            "thresholds": [{"operator": "ge", "value": "4", "unit": "unit:mm"}],
            "missing_input_handling": "skip",
            "interpretation_limits": "simulation",
            "source_permissions": "test use",
        }
        for name, kind in [("scale", "instrument"), ("band", "score")]
    ]
    rule = {
        **base("sequence", "rule"),
        "guard": {"op": "condition", "concept": "p:ready"},
        "ordered_steps": ["sim:inspect-1", "sim:record-1"],
    }
    draft = sample(domain, [*specs, rule, base("record", "step"), base("inspect", "step")], (text,))
    run = await reviewed(db_session, domain, draft)
    doc = WorkbenchDocuments(run.reviewer.sessions, run.reviewer.actor_id)
    p = run.project
    key = (await doc.read_evidence(p, "A0", STRICT)).projection.key
    result = await doc.describe(p, "A0", STRICT, key)
    assert result.extracts is None
    assert {i.kind for i in result.instruments} == {"instrument", "score"}
    assert result.instruments[0].thresholds[0].unit == "unit:mm"
    assert [s.predicate for s in result.sequences[0].steps] == ["p:inspect", "p:record"]
    extracts = (await doc.describe(p, "A0", STRICT, key, include_extracts=True)).extracts
    assert extracts and len(extracts) == 5 and all(e.anchors and e.documents for e in extracts)
    with pytest.raises(Conflict):
        await doc.describe(p, "A0", BROAD, key)


async def test_unavailable_members_never_enter_extracts(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    run = await reviewed(db_session, health, referral)
    doc = WorkbenchDocuments(run.reviewer.sessions, run.reviewer.actor_id)
    p = run.project
    key = (await doc.read_evidence(p, "A0", STRICT)).projection.key
    assert (await doc.describe(p, "A0", STRICT, key, include_extracts=True)).extracts == ()
    await run.owner.revoke(p, run.reviewer.actor_id)
    with pytest.raises(PermissionError):
        await doc.describe(p, "A0", STRICT, key)


async def test_pinned_visual_values_are_never_auto_verified(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    task = await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, referral
    )
    data = (await task.owner.manifest(task.project)).model_dump(mode="json")
    data["anchors"][0]["location"] = {
        "kind": "table",
        "row": 1,
        "column": 3,
        "headers": ["Level"],
        "unit": "unit:level",
        "value": "2",
    }
    data["anchors"][1]["location"] = {
        "kind": "diagram",
        "label": "A or B",
        "top": 1,
        "left": 3,
        "width": 20,
        "height": 10,
        "start_node": "sim:root",
        "end_node": "sim:choice",
    }
    data["instructions_version"] = "kw14.1"
    data["pages"][0]["visual_ids"] = [a["id"] for a in data["anchors"]]

    manifest = Manifest.model_validate(data)
    assert "branch label" in build_request(manifest, "0" * 64, SETTINGS).prompt
    raw = proposals(referral)
    for i, row in enumerate(raw):
        row["original_wording"] = "2 A or B" if i == 0 else "A or B"

    def read() -> Outcome:
        return assess(json.dumps(raw), manifest, task.project, uuid4(), "2026-12-23T00:00:00Z")

    outcome = read()
    assert (
        outcome.submission
        and not outcome.submission.resolved_anchor_ids
        and not outcome.submission.pages
    )
    assert outcome.submission.draft.anchors == manifest.anchors
    raw[0]["original_wording"] = "3 A or B"
    assert read().status == "held"
    data["pages"][0]["visual_ids"] = []
    manifest = Manifest.model_validate(data)
    assert "unregistered visual" in read().issues[0].reason


@pytest.mark.parametrize(
    ("units", "held"),
    [
        (("unit:percent",), False),
        (("unit:kg",), True),
        (("unit:percent", "unit:week"), False),
        (("unit:percent", "unit:kg"), True),
        (("unit:week",), True),
    ],
)
async def test_table_finding_units(
    db_session: AsyncSession, units: tuple[str, ...], held: bool
) -> None:
    domain = experiment(
        "p:process",
        [{"id": "p:duration", "label": "Duration", "kind": "quantity", "unit": "unit:week"}],
        {"p:yield": "unit:percent"},
    )
    row = observation(
        "p:process", "p:yield", "unit:percent", quantity("p:duration", "2", "unit:week")
    )
    values = ("85", "2")[: len(units)]
    row.update(
        original_wording=" ".join(values),
        anchor_ids=[f"sim:excerpt:{n}" for n in range(len(values))],
    )
    draft = sample(domain, [row], values)
    task = await prepare(async_sessionmaker(db_session.bind, expire_on_commit=False), domain, draft)
    data = (await task.owner.manifest(task.project)).model_dump(mode="json")
    for n, unit in enumerate(units):
        data["anchors"][n]["location"] = {
            "kind": "table",
            "row": 1,
            "column": n + 1,
            "headers": [("Yield", "Duration")[n]],
            "unit": unit,
            "value": values[n],
        }
    data["instructions_version"] = "kw14.1"
    data["pages"][0]["visual_ids"] = row["anchor_ids"]
    manifest = Manifest.model_validate(data)
    outcome = assess(
        json.dumps(proposals(draft)), manifest, task.project, uuid4(), "2026-12-23T00:00:00Z"
    )
    if held:
        assert outcome.status == "held" and outcome.submission is None
        assert outcome.issues[0].row == 0 and "unit" in outcome.issues[0].reason
    else:
        assert outcome.submission and not outcome.submission.resolved_anchor_ids


async def test_manual_partition_is_reviewed_and_reversible(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    other = referral.assertions[1].model_copy(
        update={"assertion_id": "sim:other", "revision_id": "sim:other-1"}
    )
    run = await reviewed(
        db_session,
        health,
        referral.model_copy(update={"assertions": (*referral.assertions, other)}),
    )
    service = WorkbenchReview(run.reviewer.sessions, run.reviewer.actor_id)
    p = run.project
    journal = await service.journal(p, BROAD)
    pair = journal.comparison
    assert pair.alignments
    [ambiguous] = [g for g in pair.alignments if g.outcome == "indeterminate"]
    parts = tuple(
        Correspondence(manual=(k,), machine=(k,), rationale="Compared both readings")
        for k in ambiguous.manual
    )
    cmd = Command(
        comparison=pair.key,
        operation_id=uuid4(),
        target=ambiguous.id,
        action="align",
        expected=0,
        reason="Inspect each separately",
        anchors=("sim:excerpt:1",),
        partition=parts,
    )
    with pytest.raises(Conflict, match="resolve competing"):
        await service.decide(p, BROAD, cmd.model_copy(update={"action": "accept", "partition": ()}))
    with pytest.raises(Conflict, match="exactly once"):
        await service.decide(p, BROAD, cmd.model_copy(update={"partition": (parts[0], parts[0])}))
    with pytest.raises(Conflict, match="passages"):
        await service.decide(p, BROAD, cmd.model_copy(update={"anchors": ()}))
    changed = await service.decide(p, BROAD, cmd)
    assert changed.events[-1].change.after.partition == parts and ambiguous.id in changed.pending
    undo = Command(
        comparison=pair.key,
        operation_id=uuid4(),
        target=ambiguous.id,
        action="undo",
        expected=1,
        reason="Need another reading",
        reverses=1,
    )
    reopened = await service.decide(p, BROAD, undo)
    assert reopened.working == journal.working
    archive = await service.archive(p, BROAD, pair.key)
    assert await service.replay_archive(p, BROAD, archive.model_dump_json()) == reopened
