"""The offline client consumes a recorded topology, never private workbench inputs."""

from pathlib import Path

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_question import Selection, Topology
from app.services.workbench_project import Conflict
from app.services.workbench_question import WorkbenchQuestion
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_policy import BROAD, ROOT, STRICT, policy
from tests.test_workbench_project import prepare


async def test_resolve_pin_filter_and_inspect(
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
    service = WorkbenchQuestion(run.reviewer.sessions, run.reviewer.actor_id)
    await service.record(
        p,
        policy(h0.snapshot_id, health, referral),
        policy(a0.snapshot_id, health, referral),
        expected=0,
    )
    letter, form = "sim:R18-1", "sim:R19-1"
    request = Selection(
        snapshot_id=a0.snapshot_id,
        arm="A0",
        locale="fr",
        root=ROOT,
        evidence_scope=BROAD,
        expanded=(letter, form),
    )
    result = await service.resolve(p, request)
    assert result.key and result.graph and result.graph.modality == "may"
    fixture = Path(__file__).resolve().parents[2] / "frontend/src/workbench/referralReplay.json"
    assert result.graph == Topology.model_validate_json(fixture.read_text(encoding="utf-8"))
    assert await service.resolve(p, request) == result
    translated = await service.resolve(p, request.model_copy(update={"locale": "en"}))
    assert translated.key != result.key and translated.graph == result.graph
    passage = await service.inspect(p, request, result.key, letter, "sim:excerpt:1")
    assert passage.anchor == referral.anchors[1] and passage.language == "en"
    with pytest.raises(LookupError):
        await service.inspect(p, request, result.key, letter, "sim:excerpt:0")
    pinned = request.model_copy(update={"expanded": (), "pinned": (letter,), "focus": letter})
    small = await service.resolve(p, pinned)
    assert small.key and small.graph and small.focus == letter and len(small.graph.nodes) == 6
    assert [o.revision for o in small.omitted] == [form]
    assert [e.start for e in small.graph.links if e.end == letter] == ["h:specialist"]
    with pytest.raises(Conflict):
        await service.inspect(p, pinned, result.key, letter, "sim:excerpt:1")
    with pytest.raises(LookupError):
        await service.inspect(p, pinned, small.key, form, "sim:excerpt:1")
    strict = pinned.model_copy(update={"evidence_scope": STRICT})
    empty = await service.resolve(p, strict)
    assert empty.state == "empty" and not empty.key and not empty.graph and not empty.focus
    with pytest.raises(Conflict):
        await service.inspect(p, strict, small.key, letter, "sim:excerpt:1")
    with pytest.raises(ValueError):
        await service.resolve(p, pinned.model_copy(update={"focus": "sim:other"}))
    await run.owner.revoke(p, run.reviewer.actor_id)
    with pytest.raises(PermissionError):
        await service.inspect(p, pinned, small.key, letter, "sim:excerpt:1")
