"""Portable, private KW-13 fixtures. No production router or live documents."""

import csv
import io
import json
from pathlib import Path
from uuid import uuid4

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_question import Layout, SavedQuestion, Selection, Window, WindowRequest
from app.services.workbench_csv import CsvFile, ManualCsv
from app.services.workbench_project import Conflict
from app.services.workbench_question import WorkbenchQuestion, page_answer
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_export import package_from_api, preview, unpack
from tests.test_workbench_policy import BROAD, ROOT, STRICT, corpus, policy, trial
from tests.test_workbench_project import prepare


async def test_bookmark_reauthorizes_layout_and_filter(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    service, p, _, selection, app = await preview(db_session, health, referral)
    answer = await service.resolve(p, selection)
    assert answer.key
    path = f"/workbench/{p}"
    layout = Layout(view="hyper", zoom=1.5, positions={ROOT: (12, 18)})
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        folded = selection.model_copy(update={"expanded": ()})
        window = WindowRequest(selection=folded, limit=1)
        result = await client.post(path + "/window", json=window.model_dump(mode="json"))
        first = Window.model_validate_json(result.content)
        assert first.total_omitted == 2 and first.next_offset == 1
        window = window.model_copy(update={"offset": 1, "version": first.version})
        result = await client.post(path + "/window", json=window.model_dump(mode="json"))
        last = Window.model_validate_json(result.content)
        assert last.next_offset is None and last.answer.graph == first.answer.graph
        assert (
            first.answer.omitted + last.answer.omitted == (await service.resolve(p, folded)).omitted
        )
        with pytest.raises(Conflict):
            page_answer(answer, window.model_copy(update={"selection": selection}))
        saved = await client.post(
            path + "/bookmark",
            json={
                "name": "Test",
                "selection": selection.model_dump(mode="json"),
                "key": answer.key,
                "layout": layout.model_dump(mode="json"),
            },
        )
        assert saved.status_code == 200 and "no-store" in saved.headers["cache-control"]
        assert "original_wording" not in saved.text
        file = SavedQuestion.model_validate_json(saved.content)
        assert file.owner == service.actor_id
        response = await client.post(path + "/reopen", json=saved.json())
        assert response.json()["answer"] == answer.model_dump(mode="json")
        assert Layout.model_validate(response.json()["layout"]) == layout
    with pytest.raises(PermissionError):
        await service.reopen(p, file.model_copy(update={"owner": uuid4()}))
    with pytest.raises(Conflict):
        await service.reopen(
            p,
            file.model_copy(
                update={"selection": selection.model_copy(update={"evidence_scope": STRICT})}
            ),
        )
    with pytest.raises(ValueError, match="outside current"):
        await service.reopen(
            p,
            file.model_copy(
                update={"layout": layout.model_copy(update={"positions": {"sim:outside": (0, 0)}})}
            ),
        )


async def test_withdrawal_chain_survives_paging_and_export(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    domain, draft, inputs = corpus(
        health,
        referral,
        ("sim:removed", "supports", "pain", trial("study:a", 0.8)),
        ("sim:other", "contradicts", "pain", trial("study:b", 0.7)),
    )
    reader, p, _, selection, app = await preview(db_session, domain, draft)
    old = await reader.resolve(p, selection)
    assert old.key and old.graph
    pair = await reader.reveal(p)
    dependencies = {"sim:f1": ("sim:f0",), "sim:R18-1": ("sim:f1",)}
    revised = inputs.model_copy(
        update={
            "withdrawn_documents": ("sim:removed",),
            "assessments": tuple(
                a.model_copy(update={"requires": dependencies.get(a.revision_id, ())})
                for a in inputs.assessments
            ),
        }
    )
    await reader.record(
        p,
        revised.model_copy(update={"snapshot_id": pair.manual.freeze.snapshot_id}),
        revised.model_copy(update={"snapshot_id": pair.machine.freeze.snapshot_id}),
        expected=1,
    )
    with pytest.raises(Conflict):
        await reader.download(p, selection, old.key)
    current, data = await package_from_api(app, p, selection)
    assert current.graph and {g.revision for g in current.graph.groups} == {ROOT, "sim:R19-1"}
    first = page_answer(current, WindowRequest(selection=selection, limit=1))
    rest = page_answer(current, WindowRequest(selection=selection, offset=1, version=first.version))
    omissions = [o.model_dump(mode="json") for o in first.answer.omitted + rest.answer.omitted]
    assert omissions == json.loads(unpack(data)["manifest.json"])["omissions"]
    assert {o["revision"]: o for o in omissions} == {
        "sim:f0": {"revision": "sim:f0", "reason": "withdrawn_document"},
        "sim:f1": {
            "revision": "sim:f1",
            "reason": "incomplete_dependency",
            "blocked_by": ["sim:f0"],
        },
        "sim:R18-1": {
            "revision": "sim:R18-1",
            "reason": "incomplete_dependency",
            "blocked_by": ["sim:f1"],
        },
    }


async def test_expand_complete_steps_and_limit(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    extra = tuple(
        referral.assertions[1].model_copy(
            update={"revision_id": f"sim:step-{i}", "assertion_id": f"sim:item-{i}"}
        )
        for i in range(25)
    )
    sample = referral.model_copy(update={"assertions": referral.assertions + extra})
    task = await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, sample
    )
    p = task.project
    await task.author.save(p, "H0", task.payload(), expected=0)
    await task.worker.save(p, "A0", task.payload(machine=True), expected=0)
    h = await task.author.freeze(p, "H0", expected=1)
    a = await task.worker.freeze(p, "A0", expected=1)
    service = WorkbenchQuestion(task.reviewer.sessions, task.reviewer.actor_id)
    left, right = policy(h.snapshot_id, health, sample), policy(a.snapshot_id, health, sample)
    await service.record(p, left, right, expected=0)
    selection = Selection(
        snapshot_id=a.snapshot_id,
        arm="A0",
        locale="fr",
        root=ROOT,
        evidence_scope=BROAD,
        pinned=("sim:R18-1",),
        focus="sim:R18-1",
    )
    answer = await service.resolve(p, selection)
    page = page_answer(answer, WindowRequest(selection=selection, limit=10))
    assert page.total_omitted == 26 and len(page.answer.omitted) == 10
    with pytest.raises(Conflict):
        page_answer(answer, WindowRequest(selection=selection, offset=10))
    for count in range(3, 19, 3):
        assert answer.key
        step = await service.expand(p, answer.selection, answer.key)
        answer = step.answer
        assert answer.focus == "sim:R18-1" and answer.graph
        assert len(answer.graph.nodes) == 6 + count and step.remaining == 26 - count
        assert len({g.revision for g in answer.graph.groups}) == 2 + count
    assert answer.key
    limit = await service.expand(p, answer.selection, answer.key)
    assert limit.refocus_required and limit.answer == answer and limit.remaining == 8
    saved = await service.bookmark(
        p, answer.selection, answer.key, "Test", Layout(view="hyper", zoom=1)
    )
    assert saved.layout.view == "list"
    rules = left.rules.model_copy(update={"version": "next", "minimum_studies": 3})
    await service.record(
        p,
        left.model_copy(update={"rules": rules}),
        right.model_copy(update={"rules": rules}),
        expected=1,
    )
    with pytest.raises(Conflict):
        await service.reopen(p, saved)
    await task.owner.revoke(p, task.reviewer.actor_id)
    with pytest.raises(PermissionError):
        await service.reopen(p, saved)


async def test_manual_csv_round_trip_mapping_and_losses(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    run = await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, referral
    )
    author = ManualCsv(run.author.sessions, run.author.actor_id)
    p = run.project
    payload = json.loads(run.payload())
    payload["draft"]["assertions"][0]["original_wording"] = "=2+2, é\nA physician may"
    original = await run.author.save(p, "H0", json.dumps(payload), expected=0)
    file = CsvFile.model_validate_json((await author.export_csv(p)).model_dump_json())
    assert "'=2+2" in file.content
    example = Path(__file__).parent / "fixtures" / "workbench-manual.csv"
    demo = file.model_copy(update={"content": example.read_text(encoding="utf-8")})
    example_preview = await author.preview_csv(p, demo)
    assert example_preview.submission and len(example_preview.submission.draft.assertions) == 3
    assert not example_preview.pending and not example_preview.coverage
    renamed = file.model_copy(
        update={
            "mapping": {**file.mapping, "external_id": "ID"},
            "content": file.content.replace('"external_id"', '"ID"', 1),
        }
    )
    staged = await author.preview_csv(p, renamed)
    assert not staged.pending and not staged.coverage and staged.submission == original.submission
    assert await author.import_csv(p, renamed, expected=0) == original
    # In a second project the author can stage an identical manifest, never
    # the original project identity. Missing checks still prevent freeze.
    target = await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, referral
    )
    receiver = ManualCsv(target.author.sessions, target.author.actor_id)
    incomplete = renamed.model_copy(update={"pages": ()})
    assert (await receiver.preview_csv(target.project, incomplete)).coverage
    imported = await receiver.import_csv(target.project, incomplete, expected=0)
    assert imported.submission.draft.assertions == original.submission.draft.assertions
    assert imported.submission.draft.project_id == f"project:{target.project}"
    with pytest.raises(Conflict, match="incomplete"):
        await receiver.freeze(target.project, "H0", expected=1)
    rows = list(csv.reader(io.StringIO(file.content, newline="")))

    def mapped(records: list[list[str]]) -> CsvFile:
        output = io.StringIO(newline="")
        csv.writer(output).writerows(records)
        return file.model_copy(update={"content": output.getvalue()})

    with pytest.raises(ValueError, match="duplicate external ID"):
        await author.preview_csv(p, mapped([*rows, rows[1]]))
    rows[1][1] = "sim:foreign"
    with pytest.raises(ValueError, match="line 3: flat"):
        await author.preview_csv(p, mapped(rows))
    rows[1][-1] = ""
    pending = mapped(rows)
    assert (await author.preview_csv(p, pending)).submission is None
    with pytest.raises(ValueError, match="structuring"):
        await author.import_csv(p, pending, expected=1)
    with pytest.raises(PermissionError):
        await ManualCsv(run.worker.sessions, run.worker.actor_id).preview_csv(p, file)
