"""Offline reviewer journal and authorized comparison archive."""

import csv
import io
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_review import Command
from app.services.workbench_project import Conflict
from app.services.workbench_review import WorkbenchReview, review_csv
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_policy import BROAD, STRICT, policy
from tests.test_workbench_project import prepare


async def test_correction_reversal_csv_and_authorized_replay(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    run = await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, referral
    )
    p = run.project
    await run.author.save(p, "H0", run.payload(), expected=0)
    await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
    h0 = await run.author.freeze(p, "H0", expected=1)
    a0 = await run.worker.freeze(p, "A0", expected=1)
    reviewer = WorkbenchReview(run.reviewer.sessions, run.reviewer.actor_id)
    await reviewer.record(
        p,
        policy(h0.snapshot_id, health, referral),
        policy(a0.snapshot_id, health, referral),
        expected=0,
    )
    original = await reviewer.journal(p, BROAD)
    pair = original.comparison
    assert pair.alignments and len(original.pending) == 3
    target = pair.alignments[1].id
    letter = original.working[1].assertions[0]
    corrected = letter.model_copy(
        update={
            "revision_id": "sim:R18-edit",
            "origin": "manual",
            "parent_revision_id": letter.revision_id,
        }
    )
    cmd = Command(
        comparison=pair.key,
        operation_id=uuid4(),
        target=target,
        action="correct",
        expected=0,
        reason='=edited, "letter"\nline two',
        anchors=letter.anchor_ids,
        correction=corrected,
    )
    with pytest.raises(Conflict, match="passages"):
        await reviewer.decide(p, BROAD, cmd.model_copy(update={"anchors": ()}))
    edited = await reviewer.decide(p, BROAD, cmd)
    assert edited == await reviewer.decide(p, BROAD, cmd)
    assert len(edited.pending) == 2 and edited.working[1].assertions == (corrected,)
    with pytest.raises(Conflict, match="stale"):
        await reviewer.decide(p, BROAD, cmd.model_copy(update={"operation_id": uuid4()}))
    undo = Command(
        comparison=pair.key,
        operation_id=uuid4(),
        target=target,
        action="undo",
        expected=1,
        reason="Reopen after checking the form",
        reverses=1,
    )
    reopened = await reviewer.decide(p, BROAD, undo)
    assert reopened.working == original.working and len(reopened.events) == 2
    assert reopened.comparison == pair and reopened.pending == original.pending
    archive = await reviewer.archive(p, BROAD, pair.key)
    assert archive.manual and archive.manual.freeze == h0 and archive.machine.freeze == a0
    raw = archive.model_dump_json()
    assert await reviewer.replay_archive(p, BROAD, raw) == reopened
    with pytest.raises(Conflict):
        await reviewer.replay_archive(p, BROAD, raw.replace("Reopen after", "Changed after"))
    rows = list(csv.DictReader(io.StringIO(review_csv(archive))))
    assert len(rows) == 4 and rows[1]["reason"] == "'" + cmd.reason and rows[2]["action"] == "undo"
    strict = await reviewer.compare(p, STRICT)
    with pytest.raises(PermissionError):
        await reviewer.archive(p, STRICT, strict.key)
    await run.owner.revoke(p, run.reviewer.actor_id)
    with pytest.raises(PermissionError):
        await reviewer.replay_archive(p, BROAD, raw)


async def test_assisted_history_cannot_be_opened_in_independent_mode(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    run = await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, referral
    )
    p = run.project
    await run.owner.mark_assisted(p)
    reviewer = WorkbenchReview(run.reviewer.sessions, run.reviewer.actor_id)
    await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
    a0 = await run.worker.freeze(p, "A0", expected=1)
    await reviewer.record_assisted(p, policy(a0.snapshot_id, health, referral), expected=0)
    pair = await reviewer.compare(p, BROAD, assisted_only=True)
    for n, action in enumerate(("accept", "reject", "defer")):
        row = pair.machine.members[n].assertion
        command = Command.model_validate(
            dict(
                comparison=pair.key,
                operation_id=uuid4(),
                target=row.revision_id,
                action=action,
                expected=n,
                reason="checked",
                anchors=row.anchor_ids,
            )
        )
        await reviewer.decide(p, BROAD, command, assisted_only=True)
    journal = await reviewer.journal(p, BROAD, assisted_only=True)
    assert journal.pending == ("sim:R19-1",) and not journal.working[1].assertions
    with pytest.raises(PermissionError):
        await reviewer.journal(p, BROAD)
    assert not (await reviewer.archive(p, BROAD, pair.key, assisted_only=True)).manual
