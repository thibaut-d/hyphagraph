"""Exercise an isolated in-process router without mounting an application route."""

import csv
import io
import json
from hashlib import sha256
from uuid import UUID
from zipfile import ZipFile

import httpx
import pytest
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api.workbench import router, service
from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_project import Manifest
from app.schemas.workbench_question import Answer, Selection
from app.services.workbench_export import WorkbenchExport, package_bytes, package_files
from app.services.workbench_project import Conflict
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_policy import BROAD, ROOT, STRICT, policy
from tests.test_workbench_project import prepare


def unpack(data: bytes) -> dict[str, bytes]:
    with ZipFile(io.BytesIO(data)) as archive:
        return {k: archive.read(k) for k in archive.namelist()}


def rows(data: bytes) -> list[dict[str, str]]:
    return list(csv.DictReader(io.StringIO(data.decode(), newline="")))


async def preview(
    db_session: AsyncSession,
    health: Domain,
    referral: Draft,
) -> tuple[WorkbenchExport, UUID, Manifest, Selection, FastAPI]:
    original = health.model_dump(mode="json")
    label = next(c for c in original["concepts"] if c["id"] == "h:liaison_letter")
    label["label"] = 'Lettre "à joindre", spécialité\nHôpital'
    domain = Domain.model_validate(original)
    sessions = async_sessionmaker(db_session.bind, expire_on_commit=False)
    run = await prepare(sessions, domain, referral)
    p = run.project
    await run.author.save(p, "H0", run.payload(), expected=0)
    await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
    h0 = await run.author.freeze(p, "H0", expected=1)
    a0 = await run.worker.freeze(p, "A0", expected=1)
    reader = WorkbenchExport(sessions, run.reviewer.actor_id)
    await reader.record(
        p,
        policy(h0.snapshot_id, domain, referral),
        policy(a0.snapshot_id, domain, referral),
        expected=0,
    )
    query = Selection(
        snapshot_id=a0.snapshot_id,
        arm="A0",
        locale="fr",
        root=ROOT,
        evidence_scope=BROAD,
        expanded=("sim:R18-1", "sim:R19-1"),
    )
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[service] = lambda: reader
    return reader, p, await reader.manifest(p), query, app


async def package_from_api(
    app: FastAPI, project_id: UUID, query: Selection
) -> tuple[Answer, bytes]:
    url = f"/workbench/{project_id}"
    body = query.model_dump(mode="json")
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        result = await client.post(url + "/resolve", json=body)
        assert result.status_code == 200 and "no-store" in result.headers["cache-control"]
        answer = Answer.model_validate(result.json())
        assert answer.graph and answer.key
        current = {"selection": body, "key": answer.key}
        group = answer.graph.groups[0]
        anchor = await client.post(
            url + "/inspect",
            json={**current, "revision": group.revision, "anchor": group.anchors[0]},
        )
        assert anchor.status_code == 200 and anchor.json()["anchor"]["id"] == group.anchors[0]
        archive = await client.post(url + "/download", json=current)
        assert archive.status_code == 200 and "no-store" in archive.headers["cache-control"]
        return answer, archive.content


async def test_preloaded_package_expires_on_policy_change(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    reader, project, manifest, query, app = await preview(db_session, health, referral)
    old, package = await package_from_api(app, project, query)
    assert old.key and old.graph
    pair = await reader.reveal(project)
    manual = policy(pair.manual.freeze.snapshot_id, manifest.domain, referral)
    machine = policy(pair.machine.freeze.snapshot_id, manifest.domain, referral)
    rules = manual.rules.model_copy(update={"version": "pilot.3", "minimum_studies": 3})
    await reader.record(
        project,
        manual.model_copy(update={"rules": rules}),
        machine.model_copy(update={"rules": rules}),
        expected=1,
    )
    # Even identical rendered nodes cannot authorize an obsolete download or passage.
    current, _ = await package_from_api(app, project, query)
    assert current.graph == old.graph and current.key != old.key
    with pytest.raises(Conflict, match="stale"):
        await reader.download(project, query, old.key, verify=package)
    group = old.graph.groups[0]
    with pytest.raises(Conflict):
        await reader.inspect(project, query, old.key, group.revision, group.anchors[0])


async def test_exact_package_and_authority(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    reader, p, manifest, query, app = await preview(db_session, health, referral)
    answer, data = await package_from_api(app, p, query)
    graph, key = answer.graph, answer.key
    assert graph and key
    files = unpack(data)
    descriptor = json.loads(files["manifest.json"])
    assert descriptor["counts"] == {"nodes": 7, "relationships": 6, "sources": 1}
    for name, digest in descriptor["sha256"].items():
        assert sha256(files[name]).hexdigest() == digest
    assert {row["id"] for row in rows(files["nodes.csv"])} == {n.id for n in graph.nodes}
    assert {row["id"] for row in rows(files["relationships.csv"])} == {e.id for e in graph.links}
    assert {a["id"] for a in rows(files["sources.csv"])} == {"sim:document:1"}
    issuer = 'Institut "Évaluation", département\nSanté'
    document = manifest.documents[0].model_copy(update={"issuer": issuer})
    quoted = package_files(answer, manifest.model_copy(update={"documents": (document,)}))
    assert rows(quoted["sources.csv"])[0]["issuer"] == issuer
    assert "normalized_text" not in files["audit.json"].decode()
    assert await reader.download(p, query, key, verify=data) == data
    other = query.model_copy(update={"expanded": (), "pinned": ("sim:R18-1",)})
    changed, download = await package_from_api(app, p, other)
    assert changed.key != key and len(rows(unpack(download)["nodes.csv"])) == 6
    with pytest.raises(Conflict):
        await reader.download(p, other, key)
    with pytest.raises(Conflict):
        await reader.download(p, query.model_copy(update={"evidence_scope": STRICT}), key)
    files["nodes.csv"] += b"corruption"
    with pytest.raises(Conflict, match="checksum"):
        await reader.download(p, query, key, verify=package_bytes(files))
    edge = graph.links[0].model_copy(update={"end": "sim:foreign"})
    broken = graph.model_copy(update={"links": (edge, *graph.links[1:])})
    with pytest.raises(Conflict, match="orphan"):
        package_files(answer.model_copy(update={"graph": broken}), manifest)
    app.dependency_overrides.clear()
    url = f"/workbench/{p}/download"
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        body = {"selection": query.model_dump(mode="json"), "key": key}
        assert (await client.post(url, json=body)).status_code == 401
        author = (await reader.reveal(p)).manual.edition.actor_id
        assert author is not None
        app.dependency_overrides[service] = lambda: WorkbenchExport(reader.sessions, author)
        assert (await client.post(url, json=body)).status_code == 403
