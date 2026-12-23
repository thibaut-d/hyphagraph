"""Isolated KW-03 runs using the synthetic KW-02 referral corpus."""

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID, uuid4

import pytest
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.user import User
from app.models.workbench import WorkEvent
from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_project import Assignment, Manifest, SelectedPage
from app.services.workbench_project import Conflict, WorkbenchProjectService
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft


@dataclass
class Run:
    project: UUID
    owner: WorkbenchProjectService
    author: WorkbenchProjectService
    worker: WorkbenchProjectService
    reviewer: WorkbenchProjectService
    reference: WorkbenchProjectService
    draft: Draft

    def payload(self, version: int = 1, *, machine: bool = False) -> str:
        draft = self.draft.model_dump(mode="json")
        draft["project_id"] = f"project:{self.project}"
        draft["snapshot_id"] = f"external:edition-{version}"
        if not machine:
            for assertion in draft["assertions"]:
                assertion["origin"] = "manual"
        return json.dumps(
            {
                "draft": draft,
                "pages": [
                    {
                        "document_revision_id": document.revision_id,
                        "page": 6,
                        "status": "processed",
                        "inspected_visual_ids": ["sim:diagram"] if index == 0 else [],
                    }
                    for index, document in enumerate(self.draft.documents)
                ],
                "resolved_anchor_ids": [a.id for a in self.draft.anchors],
            }
        )


async def prepare(
    sessions: async_sessionmaker[AsyncSession],
    domain: Domain,
    draft: Draft,
    *,
    budget_cents: int = 0,
) -> Run:
    users = [uuid4() for _ in range(5)]
    async with sessions.begin() as db:
        db.add_all(
            [
                User(id=uid, email=f"{uid}@example.invalid", hashed_password="disabled")
                for uid in users
            ]
        )
    services = [WorkbenchProjectService(sessions, uid) for uid in users]
    manifest = Manifest(
        question="Which documents accompany each option?",
        cutoff=datetime(2026, 12, 22, tzinfo=UTC),
        domain=domain,
        dictionary_version="sim.1",
        instructions_version="i.2",
        schema_version="kw.2",
        comparison_version="sim.1",
        policy_version="pilot.2",
        evidence_scope="sim:allEvidence",
        scoring_unit="assertion",
        spending_limit_cents=budget_cents,
        documents=draft.documents,
        anchors=draft.anchors,
        pages=tuple(
            SelectedPage(
                document_revision_id=document.revision_id,
                page=6,
                visual_ids=("sim:diagram",) if index == 0 else (),
            )
            for index, document in enumerate(draft.documents)
        ),
    )
    project = await services[0].create(
        manifest,
        (
            Assignment(user_id=users[1], role="author"),
            Assignment(user_id=users[2], role="worker"),
            Assignment(user_id=users[3], role="reviewer"),
            Assignment(user_id=users[4], role="reference"),
        ),
    )
    return Run(project, services[0], services[1], services[2], services[3], services[4], draft)


@pytest.fixture
async def run(db_session: AsyncSession, health: Domain, referral: Draft) -> Run:
    return await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, referral
    )


async def test_independent_arms_double_freeze_audit_and_revocation(run: Run) -> None:
    p = run.project
    await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
    await run.worker.read(p, "A0")
    await run.worker.freeze(p, "A0", expected=1)
    await run.author.save(p, "H0", run.payload(), expected=0)
    await run.reference.save(p, "R", run.payload(), expected=0)
    for service in (run.author, run.reference, run.reviewer, run.owner):
        with pytest.raises(PermissionError):
            await service.read(p, "A0", 1)
    with pytest.raises(PermissionError):
        await run.worker.read(p, "H0")
    with pytest.raises(PermissionError):
        await run.author.save(p, "A0", "invalid", expected=0)
    with pytest.raises(PermissionError):
        await run.reviewer.reveal(p)
    with pytest.raises(PermissionError):
        await run.worker.freeze(p, "H0", expected=1)

    seal = await run.author.freeze(p, "H0", expected=1)
    assert seal == await run.author.freeze(p, "H0", expected=1)
    pair = await run.reviewer.reveal(p)
    assert pair.manual.freeze == seal
    assert pair.manual.freeze.digest != pair.machine.freeze.digest
    assert pair.manual.edition.actor_id == run.author.actor_id
    assert pair.machine.edition.actor_id == run.worker.actor_id
    with pytest.raises(PermissionError):
        await run.author.reveal(p)
    with pytest.raises(PermissionError):
        await run.reviewer.read(p, "R")
    with pytest.raises(Conflict, match="frozen"):
        await run.author.save(p, "H0", run.payload(2), expected=1)
    await run.owner.revoke(p, run.reviewer.actor_id)
    with pytest.raises(PermissionError):
        await run.reviewer.reveal(p)
    with pytest.raises(PermissionError):
        await run.reviewer.manifest(p)
    async with run.owner.sessions() as db:
        decisions = await db.scalars(
            select(WorkEvent.allowed).where(
                WorkEvent.project_id == p,
                WorkEvent.action == "reveal",
            )
        )
        assert sorted(decisions) == [False, False, False, True]


async def test_disclosed_pair_cannot_be_revealed_as_independent(run: Run) -> None:
    p = run.project
    await run.owner.mark_assisted(p)
    await run.author.save(p, "H0", run.payload(), expected=0)
    await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
    await run.author.freeze(p, "H0", expected=1)
    await run.worker.freeze(p, "A0", expected=1)
    with pytest.raises(PermissionError):
        await run.reviewer.reveal(p)


async def test_lineage_and_identical_import_replay(run: Run) -> None:
    p = run.project
    initial = await run.author.save(p, "H0", run.payload(), expected=0)
    assert await run.author.save(p, "H0", run.payload(), expected=0) == initial
    assert (
        initial.submission.draft.assertions
        == (await run.author.read(p, "H0")).submission.draft.assertions
    )
    changed = json.loads(run.payload())
    letter = changed["draft"]["assertions"][1]
    letter["original_wording"] = "A revised simulated example"
    with pytest.raises(Conflict, match="import ID"):
        await run.author.save(p, "H0", json.dumps(changed), expected=1)
    changed["draft"]["snapshot_id"] = "external:edition-2"
    with pytest.raises(Conflict, match=r"assertions\[1\] reused"):
        await run.author.save(p, "H0", json.dumps(changed), expected=1)
    letter["revision_id"] = "sim:R18-2"
    with pytest.raises(Conflict, match="predecessor"):
        await run.author.save(p, "H0", json.dumps(changed), expected=1)
    letter["parent_revision_id"] = "sim:R18-1"
    with pytest.raises(Conflict, match="stale"):
        await run.author.save(p, "H0", json.dumps(changed), expected=0)
    saved = await run.author.save(p, "H0", json.dumps(changed), expected=1)
    assert saved.number == 2
    assert saved.submission.draft.assertions[1].revision_id == "sim:R18-2"
    assert (await run.author.read(p, "H0", 1)) == initial
    with pytest.raises(Conflict, match="stale"):
        await run.author.freeze(p, "H0", expected=1)
    assert (await run.author.freeze(p, "H0", expected=2)).number == 2


@pytest.mark.parametrize(
    "gap",
    ["missing", "truncated", "unreadable", "awaiting_visual_check", "unresolved", "uninspected"],
)
async def test_incomplete_edition_is_recoverable_but_cannot_freeze(run: Run, gap: str) -> None:
    payload = json.loads(run.payload())
    if gap == "missing":
        payload["pages"] = []
    elif gap == "unresolved":
        payload["resolved_anchor_ids"].pop()
    elif gap == "uninspected":
        payload["pages"][0]["inspected_visual_ids"] = []
    else:
        payload["pages"][0]["status"] = gap
    saved = await run.author.save(run.project, "H0", json.dumps(payload), expected=0)
    assert saved.gaps[0].startswith(gap)
    with pytest.raises(Conflict, match=gap):
        await run.author.freeze(run.project, "H0", expected=1)
    assert not (await run.author.save(run.project, "H0", run.payload(2), expected=1)).gaps
    assert (await run.author.freeze(run.project, "H0", expected=2)).number == 2


async def test_project_and_source_binding_and_row_errors(run: Run) -> None:
    p = run.project
    manifest = await run.author.manifest(p)
    with pytest.raises(ValueError, match="duplicate project member"):
        await run.owner.create(manifest, (Assignment(user_id=run.owner.actor_id, role="worker"),))
    other = await run.owner.create(
        manifest, (Assignment(user_id=run.author.actor_id, role="author"),)
    )
    with pytest.raises(PermissionError):
        await run.worker.manifest(other)
    with pytest.raises(ValueError, match="foreign project"):
        await run.author.save(other, "H0", run.payload(), expected=0)
    with pytest.raises(ValueError, match="origin incompatible"):
        await run.author.save(p, "H0", run.payload(machine=True), expected=0)
    with pytest.raises(ValueError, match="duplicate JSON key"):
        await run.author.save(p, "H0", '{"draft": {}, "draft": {}}', expected=0)
    payload = json.loads(run.payload())
    payload["draft"]["anchors"][0]["page"] = 42
    with pytest.raises(ValueError, match="source selection"):
        await run.author.save(p, "H0", json.dumps(payload), expected=0)
    del payload["draft"]["assertions"][2]["kind"]
    with pytest.raises(ValidationError) as invalid:
        await run.author.save(p, "H0", json.dumps(payload), expected=0)
    assert invalid.value.errors()[0]["loc"] == ("draft", "assertions", 2)
    with pytest.raises(LookupError):
        await run.author.read(p, "H0")
