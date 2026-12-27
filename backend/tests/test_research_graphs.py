"""Exercise authenticated graph storage on the test database, including real inference."""

import json
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from unittest.mock import AsyncMock
from uuid import UUID, uuid4

import pytest
import pytest_asyncio
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.document_extraction_routes.document import router as documents
from app.api.physician_examples import router as physician
from app.api.research_graphs import router
from app.database import get_db
from app.llm.base import LLMError, LLMResponse
from app.models.relation_revision import RelationRevision
from app.models.research_graph import PhysicianRun
from app.models.source_revision import SourceRevision
from app.models.user import User
from app.schemas.entity import EntityWrite
from app.schemas.relation import RelationWrite, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services import physician_preparation, publication_passages
from app.services.abstract_location import HEADER
from app.services.entity_service import EntityService
from app.services.inference_service import InferenceService
from app.services.relation_service import RelationService
from app.services.source_service import SourceService
from app.utils.auth import create_access_token, decode_access_token_payload
from app.utils.relation_context import build_relation_context_payload

URL = "/api/research-graphs"


@pytest_asyncio.fixture
async def graph_case(db_session):
    app = FastAPI()
    app.include_router(router, prefix="/api")
    app.include_router(documents, prefix="/api")
    app.include_router(physician, prefix="/api")

    async def session():
        yield db_session

    app.dependency_overrides[get_db] = session
    users = [
        User(email=f"{uuid4()}@example.org", hashed_password="", is_verified=True) for _ in range(2)
    ]
    db_session.add_all(users)
    await db_session.commit()
    headers = [
        {
            "Authorization": "Bearer "
            + create_access_token({"sub": str(user.id), "tv": user.token_version})
        }
        for user in users
    ]
    topic = await EntityService(db_session).create(EntityWrite(slug="exercise"))
    outcome = await EntityService(db_session).create(EntityWrite(slug="sleep"))
    for i in range(2):
        source = await SourceService(db_session).create(
            SourceWrite(
                kind="study", title=f"Report {i}", year=2022, url=f"https://example.org/{i}"
            )
        )
        await RelationService(db_session).create(
            RelationWrite(
                source_id=source.id,
                kind="treats",
                direction="supports",
                confidence=0.8,
                evidence_context={"outcome": "sleep", "assertion_text": "Improved sleep"},
                roles=[
                    RoleRevisionWrite(entity_id=topic.id, role_type="agent"),
                    RoleRevisionWrite(entity_id=outcome.id, role_type="target"),
                ],
            )
        )
    reading = await InferenceService(db_session).infer_for_entity(topic.id)
    pins = [
        dict(
            claim=reading.claim_inferences[0].claim_id,
            relation=str(r.id),
            source=str(r.source_id),
            revision=str(r.roles[0].relation_revision_id),
        )
        for r in reading.relations_by_kind["treats"]
    ]
    assert len(pins) == 2
    body = dict(entity_id=str(topic.id), pins=pins, name="  Sleep review  ")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client, headers, body


@pytest_asyncio.fixture
async def has_case(graph_case, db_session, monkeypatch):
    from app.services.preparation_text import HAS_INDEX

    client, (owner, other), body = graph_case
    pin = body["pins"][0]
    source = await db_session.scalar(
        sa.select(SourceRevision).where(
            SourceRevision.source_id == UUID(pin["source"]), SourceRevision.is_current.is_(True)
        )
    )
    relation = await db_session.get(RelationRevision, UUID(pin["revision"]))
    source.kind = "guideline"
    source.url = "https://example.org/guide.pdf"
    link = source.url + "#page=13"
    excerpt = "The original passage includes an explicit condition."
    source.document_text = f"R.25 · {link}\n{excerpt}"
    relation.kind = "other"
    relation.direction = None
    relation.scope = dict(
        guidance_key="sample/R.25",
        guidance_type="guideline",
        guidance_grade="AE",
        guidance_digest="d" * 64,
        passage_url=link,
        evidence_context=dict(
            statement_kind="background",
            study_design="guideline",
            assertion_text="Unverified paraphrase",
        ),
    )
    await db_session.commit()
    monkeypatch.setitem(
        HAS_INDEX,
        source.url,
        dict(
            key="sample",
            edition="2025-06",
            sha256="a" * 64,
            entries={"R.25": [13, 100, publication_passages.digest(["d" * 64, "AE", excerpt])]},
        ),
    )
    path = f"{URL}/publications/{pin['source']}/preparation"
    response = await client.get(path, headers=owner)
    assert response.status_code == 200 and response.headers["cache-control"] == "private, no-store"
    plan = response.json()
    assert not plan["topics"] and not plan["extract_revision"] and not plan["can_attach"]
    assert plan["guidance"]["items"] == [
        dict(
            relation=pin["relation"],
            locator="HAS · 2025-06 · R.25 · p. 13 · AE",
            excerpt=excerpt,
            url=link,
        )
    ]
    command = dict(
        question="What are the conditions?",
        language="en",
        relations=[pin["relation"]],
        fingerprint=plan["fingerprint"],
    )
    provider = AsyncMock()
    provider.generate.return_value = LLMResponse(
        content=json.dumps(
            dict(
                entry="followup",
                scope="Adults",
                limits="One passage only",
                findings=[dict(index=1, wording="Conditional.", quote="an explicit condition")],
            )
        ),
        model="model",
        usage={},
    )
    monkeypatch.setattr(physician_preparation, "get_llm_provider", lambda: provider)
    return client, owner, other, source, pin, path, command, provider


@pytest.mark.asyncio
async def test_private_guidance_run(has_case, db_session):
    from app.models.long_running_job import LongRunningJob
    from app.services.long_running_job_service import load_owned_job
    from app.utils.errors import AppException

    client, owner, other, source, pin, path, command, provider = has_case
    assert (await client.get(URL + "/guidance")).status_code == 401
    assert (await client.get(URL + "/guidance", headers=owner)).json() == [
        dict(id=pin["source"], title=source.title, edition="2025-06")
    ]
    assert (await client.post(path + "/guidance", json=command)).status_code == 401
    provider.generate.assert_not_awaited()
    response = await client.post(path + "/guidance", headers=owner, json=command)
    assert response.status_code == 201 and response.headers["cache-control"] == "private, no-store"
    result = response.json()
    prompt = provider.generate.await_args.kwargs["prompt"]
    assert "original passage" in prompt and "Unverified paraphrase" not in prompt
    (citation,) = result["proposal"]["citations"]
    assert citation["revision"] == pin["revision"] and citation["source_revision"] == str(source.id)
    assert citation["document"]["sha256"] == "a" * 64 and citation["document"]["start"] == 100
    assert result["document_only"] and "original" not in result
    job = await db_session.get(LongRunningJob, UUID(result["run_id"]))
    assert job.result_payload["original"] == provider.generate.return_value.content
    with pytest.raises(AppException) as missing:
        await load_owned_job(db_session, job_id=job.id, user_id=job.user_id)
    assert missing.value.status_code == 404
    restored = (await client.get(path, headers=owner)).json()["guidance"]
    assert restored["latest"] == result and restored["selected"] == command["relations"]
    assert (await client.get(path, headers=other)).json()["guidance"]["latest"] is None
    assert (await client.get(URL, headers=owner)).json() == []
    provider.generate.assert_awaited_once()


@pytest.mark.asyncio
async def test_guidance_rejects_foreign_duplicate_or_forged_evidence(has_case):
    client, owner, _, _, _, path, command, provider = has_case
    for edit in [
        dict(relations=[str(uuid4())]),
        dict(relations=command["relations"] * 2),
        dict(relations=[]),
        dict(relations=[str(uuid4()) for _ in range(9)]),
        dict(fingerprint="0" * 64),
        dict(excerpt="Forged"),
    ]:
        response = await client.post(path + "/guidance", headers=owner, json=command | edit)
        assert response.status_code == 422
    provider.generate.assert_not_awaited()


@pytest.mark.asyncio
async def test_changed_guidance_cannot_resurface(has_case, db_session):
    client, owner, _, source, _, path, command, provider = has_case

    async def change(**kwargs):
        source.document_text += " altered"
        await db_session.commit()
        return provider.generate.return_value

    provider.generate.side_effect = change
    assert (await client.post(path + "/guidance", headers=owner, json=command)).status_code == 422
    plan = (await client.get(path, headers=owner)).json()
    assert plan["missing"] == 1 and not plan["guidance"]["items"]
    latest = plan["guidance"]["latest"]
    assert latest["issue"] == "changed" and not latest["proposal"] and not latest["question"]
    assert (await client.post(path + "/guidance", headers=owner, json=command)).status_code == 422
    provider.generate.assert_awaited_once()


@pytest.mark.asyncio
async def test_history_restore_and_conflicting_updates(graph_case, db_session):
    client, (owner, _), body = graph_case
    response = await client.post(URL, json=body, headers=owner)
    assert response.status_code == 201
    saved = response.json()
    assert saved["number"] == 1 and saved["name"] == "Sleep review"
    assert saved["pins"] == body["pins"]
    assert response.headers["cache-control"] == "private, no-store"
    path = f"{URL}/{saved['graph_id']}/versions"
    draft = dict(expected_version=1, based_on=1, pins=body["pins"][:1])
    assert (await client.post(path, headers=owner, json=draft)).status_code == 201
    assert (await client.post(path, headers=owner, json=draft)).status_code == 409
    db_session.expunge_all()
    original = (await client.get(path + "/1", headers=owner)).json()
    assert original == saved
    restored = await client.post(
        path,
        headers=owner,
        json={
            **draft,
            "pins": original["pins"],
            "expected_version": 2,
        },
    )
    assert restored.status_code == 201
    assert restored.json()["based_on"] == 1
    versions = (await client.get(path, headers=owner)).json()
    assert [(v["number"], v["count"]) for v in versions] == [(3, 2), (2, 1), (1, 2)]
    library = await client.get(URL, headers=owner, params={"entity_id": body["entity_id"]})
    assert library.json() == [versions[0]]


@pytest.mark.asyncio
async def test_private_even_with_known_graph_id(graph_case):
    client, (owner, other), body = graph_case
    assert (await client.post(URL, json=body)).status_code == 401
    saved = (await client.post(URL, headers=owner, json=body)).json()
    path = f"{URL}/{saved['graph_id']}/versions"
    library = await client.get(URL, headers=other, params={"entity_id": body["entity_id"]})
    assert library.json() == []
    assert (await client.get(path, headers=other)).status_code == 404
    assert (await client.get(path + "/1", headers=other)).status_code == 404
    draft = dict(expected_version=1, based_on=1, pins=body["pins"])
    assert (await client.post(path, headers=other, json=draft)).status_code == 404
    assert len((await client.get(path, headers=owner)).json()) == 1


@pytest.mark.asyncio
async def test_invalid_claims_sources_and_revisions_never_save(graph_case):
    client, (owner, _), body = graph_case
    a, b = body["pins"]
    for patch in [
        {"pins": []},
        {"pins": [a, a]},
        {"owner_id": str(uuid4())},
        {"name": " "},
        {"pins": [dict(a, revision=b["revision"])]},
        {"pins": [dict(a, source=b["source"])]},
        {"pins": [dict(a, claim="0" * 16)]},
        {"pins": [dict(a, relation=str(uuid4()))]},
        {"pins": [dict(a, conclusion="not a finding")]},
    ]:
        response = await client.post(URL, headers=owner, json={**body, **patch})
        assert response.status_code == 422
    assert (
        await client.get(URL, headers=owner, params={"entity_id": body["entity_id"]})
    ).json() == []


@pytest.mark.asyncio
async def test_question_follows_pair_not_review_grant(graph_case, db_session):
    client, (owner, reviewer), body = graph_case
    path = URL + "/questions"
    text = "Do both studies measure sleep at the same time?"
    data = dict(body, via=body["entity_id"], text=text, focus="pmid:29220534")
    sent = await client.post(path, headers=owner, json=data)
    assert sent.status_code == 201, sent.text
    graph = sent.json()["graph"]
    note = sent.json()["question"]
    assert graph["pins"] == body["pins"] == [a["pin"] for a in note["evidence"]]
    assert note["text"] == text and not note["changed"] and note["focus"] == data["focus"]
    listing = URL + "/" + graph["graph_id"] + "/questions"
    change = path + "/" + note["id"]
    assert (await client.get(listing, headers=owner)).json() == [note]
    reviewer_id = decode_access_token_payload(reviewer["Authorization"].split()[1])["sub"]
    shared = await client.post(
        REVIEWS,
        headers=owner,
        json=dict(
            graph_id=graph["graph_id"],
            number=1,
            reviewer_id=reviewer_id,
            question="Examine these findings",
        ),
    )
    assert shared.status_code == 201 and text not in shared.text
    detail = await client.get(REVIEWS + "/" + shared.json()["id"], headers=reviewer)
    assert detail.status_code == 200 and text not in detail.text and note["id"] not in detail.text
    assert (await client.get(listing, headers=reviewer)).status_code == 404
    search = change + "/trials"
    assert (await client.get(search, headers=reviewer)).status_code == 404
    unknown = await client.get(search, headers=owner)
    assert unknown.status_code == 200 and unknown.json() is None
    assert "no-store" in unknown.headers["cache-control"]
    assert (await client.post(change, headers=reviewer, json=dict(text="Other"))).status_code == 404
    edit = await client.post(change, headers=owner, json=dict(text="  Next wording  "))
    assert edit.status_code == 201 and edit.json()["previous_id"] == note["id"]
    assert (await client.get(search, headers=owner)).status_code == 409
    assert edit.json()["text"] == "Next wording" and edit.json()["evidence"] == note["evidence"]
    assert (await client.post(change, headers=owner, json=dict(text="Stale"))).status_code == 409
    assert (await client.get(listing, headers=owner)).json() == [edit.json()]
    await SourceService(db_session).update(
        UUID(body["pins"][0]["source"]),
        SourceWrite(kind="study", title="Changed report", url="https://example.org/new"),
    )
    fresh = (await client.get(listing, headers=owner)).json()[0]
    assert fresh["changed"] and fresh["evidence"] == note["evidence"]
    assert (
        await client.get(path + "/" + fresh["id"] + "/trials", headers=owner)
    ).status_code == 422
    assert (
        await client.post(path + "/" + fresh["id"], headers=owner, json=dict(text="New"))
    ).status_code == 422


@pytest.mark.asyncio
async def test_question_requires_a_real_path_and_owned_version(graph_case):
    client, (owner, other), body = graph_case
    path = URL + "/questions"
    a, b = body["pins"]
    data = dict(body, via=body["entity_id"], text="What changed?")
    for patch in [
        dict(pins=[a, a]),
        dict(pins=[b]),
        dict(pins=[b, dict(a, revision=str(uuid4()))]),
        dict(via=str(uuid4())),
        dict(text=" "),
        dict(focus="javascript:bogus"),
        dict(number=2),
        dict(author_id=str(uuid4())),
    ]:
        assert (await client.post(path, headers=owner, json={**data, **patch})).status_code == 422
    assert (
        await client.get(URL, headers=owner, params={"entity_id": body["entity_id"]})
    ).json() == []
    graph = (await client.post(URL, headers=owner, json=dict(body, pins=[a]))).json()
    del data["name"]
    data.update(graph_id=graph["graph_id"], number=1)
    assert (await client.post(path, headers=other, json=data)).status_code == 404
    assert (await client.post(path, headers=owner, json=data)).status_code == 422
    await client.post(
        URL + "/" + graph["graph_id"] + "/versions",
        headers=owner,
        json=dict(expected_version=1, based_on=1, pins=[a, b]),
    )
    out = await client.post(path, headers=owner, json=dict(data, number=2, pins=[b, a]))
    assert out.status_code == 201
    assert out.json()["question"]["evidence"][0]["pin"] == b


@pytest.mark.asyncio
async def test_reuse_explicit_scope_and_retraction(graph_case, db_session, monkeypatch):
    import json
    from io import BytesIO
    from zipfile import ZipFile

    client, owner, reviewer, other, submission, _ = await _submit_case(graph_case, db_session)
    entry, relation, source = await _flag(graph_case, db_session, monkeypatch)
    sent = (await client.post(REVIEWS, headers=owner, json=submission)).json()
    path = REVIEWS + "/" + sent["id"] + "/reuse"
    assert (await client.get(path, headers=other)).status_code == 404
    assert (await client.get(path)).status_code == 401

    async def workspace(actor):
        r = await client.get(path, headers=actor)
        assert r.status_code == 200, r.text
        return r.json()["items"][0]

    async def send(actor, payload, status):
        result = await client.post(path, headers=actor, json=payload)
        assert result.status_code == status, result.text

    item = await workspace(owner)
    rid = str(relation.id)
    data = dict(mode="statements", relations=[rid])

    async def preview(actor, command):
        return await client.post(path + "/preview", headers=actor, json=command)

    async def download(actor, command):
        return await client.post(path + "/download", headers=actor, json=command)

    assert (await preview(owner, data)).status_code == 422
    assert (
        await preview(owner, dict(mode="references", relations=[str(uuid4())]))
    ).status_code == 422
    refs = dict(mode="references", relations=[rid])
    reference = (await preview(owner, refs)).json()
    assert {n["kind"] for n in reference["nodes"]} == {"source", "locator"}
    assert "Improved sleep" not in str(reference) and rid not in str(reference)
    assert (await preview(reviewer, refs)).status_code == 404
    assert (await download(owner, {**refs, "fingerprint": "0" * 64})).status_code == 409
    meaning = dict(
        direction="uncertain",
        wording='Uncertain "sleep" outcome',
        scope="Group A",
        comparator="Standard care",
        timeframe="4 weeks",
        uncertainty="Interval includes zero",
    )
    proposal = dict(
        relation=rid,
        action="propose",
        reason="Check subgroup",
        meaning=meaning,
        fingerprint=item["fingerprint"],
    )
    await send(reviewer, proposal, 404)
    await send(owner, {**proposal, "meaning": dict(meaning, direction="supports")}, 422)
    await send(owner, proposal, 201)
    await send(owner, proposal, 409)
    assert (await client.get(REVIEWS, headers=reviewer)).json()[0]["reuse_pending"] == 1
    assert (await client.get(REVIEWS, headers=owner)).json()[0]["reuse_pending"] == 0

    async def decision(action, actor=reviewer, status=201):
        item = await workspace(reviewer)
        await send(
            actor,
            dict(
                relation=rid,
                action=action,
                reason="Read the excerpt",
                fingerprint=item["fingerprint"],
            ),
            status,
        )

    await decision("accept", owner, 404)
    await decision("defer")
    assert (await preview(owner, data)).status_code == 422
    for action in ["return", "accept"]:
        await send(owner, dict(proposal, fingerprint=(await workspace(owner))["fingerprint"]), 201)
        await decision(action)
    manifest = (await preview(owner, data)).json()
    doc = next(n for n in manifest["nodes"] if n["kind"] == "finding")
    assert (
        doc["direction"] == "uncertain" and doc["audit"]["original"]["original"] == "Improved sleep"
    )
    assert doc["name"] == meaning["wording"] and doc["audit"]["original"]["document"][
        "revision"
    ] == str(source.id)
    assert {r["role"] for r in manifest["relationships"]} == {
        "located_in",
        "documented_at",
        "agent",
        "target",
    }
    args = dict(data, fingerprint=manifest["fingerprint"])
    assert (await download(other, args)).status_code == 404
    package = await download(owner, args)
    assert package.status_code == 200
    assert package.content == (await download(owner, args)).content
    assert package.headers["cache-control"] == "private, no-store"
    with ZipFile(BytesIO(package.content)) as archive:
        assert json.loads(archive.read("manifest.json")) == manifest
        for member in archive.namelist():
            content = archive.read(member).decode()
            assert sent["question"] not in content and sent["author_id"] not in content
            assert sent["reviewer_id"] not in content and sent["version"]["name"] not in content
    await decision("exclude")
    assert (await download(owner, args)).status_code == 422
    entry.passage.note["fr"] = "Different"
    assert (await preview(owner, refs)).status_code == 422


@pytest.mark.asyncio
async def test_reuse_unlocated_is_ineligible(graph_case, db_session):
    client, owner, _, _, submission, _ = await _submit_case(graph_case, db_session)
    sent = (await client.post(REVIEWS, headers=owner, json=submission)).json()
    path = REVIEWS + "/" + sent["id"] + "/reuse"
    data = (await client.get(path, headers=owner)).json()
    assert data["missing"] == 1 and not data["items"]
    assert (
        await client.post(
            path + "/preview",
            headers=owner,
            json=dict(mode="references", relations=[sent["version"]["pins"][0]["relation"]]),
        )
    ).status_code == 422


def test_publication_migration_never_promotes_old_decisions():
    path = Path(__file__).parents[1] / "alembic" / "versions" / "056_physician_publications.py"
    spec = spec_from_file_location("publication_migration", path)
    migration = module_from_spec(spec)
    spec.loader.exec_module(migration)
    with sa.create_engine("sqlite://").begin() as connection:
        migration.op = Operations(MigrationContext.configure(connection))
        connection.exec_driver_sql("CREATE TABLE editorial_decisions (action TEXT)")
        connection.exec_driver_sql("INSERT INTO editorial_decisions VALUES ('approve')")
        migration.upgrade()
        assert (
            connection.exec_driver_sql("SELECT human_confirmed FROM editorial_decisions").scalar()
            == 0
        )
        assert sa.inspect(connection).get_indexes("physician_publications")[0]["unique"]
        migration.downgrade()
        assert sa.inspect(connection).get_table_names() == ["editorial_decisions"]
        assert connection.exec_driver_sql("SELECT * FROM editorial_decisions").one() == ("approve",)


def test_preparation_migration_round_trip():
    path = Path(__file__).parents[1] / "alembic" / "versions" / "054_physician_runs.py"
    spec = spec_from_file_location("preparation_migration", path)
    migration = module_from_spec(spec)
    spec.loader.exec_module(migration)
    with sa.create_engine("sqlite://").begin() as connection:
        migration.op = Operations(MigrationContext.configure(connection))
        connection.exec_driver_sql(
            "CREATE TABLE research_graph_revisions (id CHAR(32) PRIMARY KEY)"
        )
        connection.exec_driver_sql("CREATE TABLE users (id CHAR(32) PRIMARY KEY)")
        connection.exec_driver_sql("CREATE TABLE practitioner_drafts (id INTEGER PRIMARY KEY)")
        connection.exec_driver_sql("INSERT INTO practitioner_drafts VALUES (1)")
        migration.upgrade()
        assert connection.exec_driver_sql(
            "SELECT id, ai_run_id FROM practitioner_drafts"
        ).one() == (1, None)
        migration.downgrade()
        assert sa.inspect(connection).get_table_names() == [
            "practitioner_drafts",
            "research_graph_revisions",
            "users",
        ]
        assert connection.exec_driver_sql("SELECT * FROM practitioner_drafts").one() == (1,)


def test_migration_round_trip():
    path = Path(__file__).parents[1] / "alembic" / "versions" / "040_research_graphs.py"
    spec = spec_from_file_location("research_graph_migration", path)
    migration = module_from_spec(spec)
    spec.loader.exec_module(migration)
    engine = sa.create_engine("sqlite://")
    with engine.begin() as connection:
        migration.op = Operations(MigrationContext.configure(connection))
        migration.upgrade()
        assert {
            index["name"]
            for index in sa.inspect(connection).get_indexes("research_graph_revisions")
        } == {"ix_research_graph_current"}
        migration.downgrade()
        assert sa.inspect(connection).get_table_names() == []


def test_private_finding_drafts_migration_round_trip():
    path = Path(__file__).parents[1] / "alembic" / "versions" / "053_finding_drafts.py"
    spec = spec_from_file_location("draft_migration", path)
    migration = module_from_spec(spec)
    spec.loader.exec_module(migration)
    with sa.create_engine("sqlite://").begin() as connection:
        migration.op = Operations(MigrationContext.configure(connection))
        migration.upgrade()
        (index,) = sa.inspect(connection).get_indexes("finding_drafts")
        assert index["name"] == "uq_current_finding_draft" and index["unique"]
        migration.downgrade()
        assert sa.inspect(connection).get_table_names() == []


REVIEWS = URL + "/reviews"


async def _submit_case(graph_case, db):
    client, (owner, reviewer), body = graph_case

    def uid(headers):
        return decode_access_token_payload(headers["Authorization"].split()[1])["sub"]

    outsider = User(email=f"{uuid4()}@example.org", hashed_password="", is_verified=True)
    db.add(outsider)
    await db.commit()
    other = {"Authorization": "Bearer " + create_access_token({"sub": str(outsider.id), "tv": 1})}
    graph = (await client.post(URL, headers=owner, json={**body, "pins": body["pins"][:1]})).json()
    request = dict(
        graph_id=graph["graph_id"], number=1, reviewer_id=uid(reviewer), question="Review omissions"
    )
    return client, owner, reviewer, other, request, uid(owner)


@pytest.mark.asyncio
async def test_single_finding_private_request(graph_case, db_session):
    client, author, reviewer, outsider, review, author_id = await _submit_case(
        graph_case, db_session
    )
    _, _, body = graph_case
    path = URL + "/requests"
    target = dict(entity_id=body["entity_id"], pin=body["pins"][1])
    assert (await client.get(path)).status_code == 401
    result = await client.post(path + "/preview", headers=author, json=target)
    assert result.status_code == 200
    preview = result.json()
    assert preview["evidence"]["original"] == "Improved sleep"
    assert preview["evidence"]["source_revision"]
    data = dict(
        **target,
        fingerprint=preview["fingerprint"],
        reviewer_id=review["reviewer_id"],
        reason="Check the timeframe",
        proposal="Short-term only",
    )
    for patch in [
        dict(reviewer_id=author_id),
        dict(reason="  "),
        dict(original="altered"),
        dict(fingerprint="0" * 64),
        dict(pin={**target["pin"], "revision": str(uuid4())}),
    ]:
        assert (await client.post(path, headers=author, json={**data, **patch})).status_code == 422
    sent = await client.post(path, headers=author, json=data)
    assert sent.status_code == 201
    assert (await client.post(path, headers=author, json=data)).status_code == 409
    assert (await client.get(path, headers=outsider)).json() == []
    received = await client.get(path, headers=reviewer)
    assert received.headers["cache-control"] == "private, no-store"
    assert received.json() == [{**sent.json(), "received": True}]
    assert (await client.get(URL, headers=reviewer)).json() == []
    assert len((await client.get(URL, headers=author)).json()) == 1
    assert (await client.get(REVIEWS, headers=reviewer)).json() == []
    reply = path + "/" + sent.json()["id"] + "/reply"
    for actor, status in [(author, 404), (outsider, 404), (reviewer, 200), (reviewer, 404)]:
        response = await client.post(reply, headers=actor, json={"response": "Check week 8"})
        assert response.status_code == status
    record = (await client.get(path, headers=author)).json()[0]
    assert record["response"] == "Check week 8" and record["answered_at"]
    assert record["evidence"] == preview["evidence"]


@pytest.mark.asyncio
async def test_request_pins_extracted_field_and_location(graph_case, db_session, monkeypatch):
    from app.schemas.finding_request import Evidence
    from app.schemas.passage import TranscriptionRef
    from app.services.research_graph import ResearchGraphService

    client, author, reviewer, _, review, _ = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    path = URL + "/requests"
    target = dict(entity_id=body["entity_id"], pin=body["pins"][1])
    checked = ResearchGraphService.checked_reading
    source = await db_session.scalar(
        sa.select(SourceRevision).where(
            SourceRevision.source_id == UUID(target["pin"]["source"]),
            SourceRevision.is_current.is_(True),
        )
    )
    ref = TranscriptionRef(
        source_revision_id=source.id,
        relation_revision_id=target["pin"]["revision"],
        pmid="123",
        pmcid="PMC987",
        line=3,
    )
    scope = dict(timeframe="1–12 months", unrelated="not shared")

    async def located(self, entity, pins):
        reading = await checked(self, entity, pins)
        row = next(r for r in reading.relations_by_kind["treats"] if r.id == pins[0].relation)
        row.scope = scope
        row.transcription_ref = ref
        return reading

    monkeypatch.setattr(ResearchGraphService, "checked_reading", located)
    preview = (await client.post(path + "/preview", headers=author, json=target)).json()
    frozen = preview["evidence"]
    assert frozen["context"]["timeframe"] == scope["timeframe"]
    assert "unrelated" not in frozen["context"]
    assert frozen["transcription_ref"]["line"] == 3
    legacy = {k: v for k, v in frozen.items() if k not in ("context", "transcription_ref", "focus")}
    assert Evidence.model_validate(legacy).context is None
    data = dict(
        **target,
        fingerprint=preview["fingerprint"],
        focus="timeframe",
        reason="Check timing",
        proposal="Latest follow-up",
        reviewer_id=review["reviewer_id"],
    )
    for field in ("unknown", "comparator"):
        bad = await client.post(path, headers=author, json={**data, "focus": field})
        assert bad.status_code == 422
    scope["timeframe"] = "Changed"
    assert (await client.post(path, headers=author, json=data)).status_code == 422
    scope["timeframe"] = "1–12 months"
    ref.line = 4
    assert (await client.post(path, headers=author, json=data)).status_code == 422
    ref.line = 3
    assert (await client.post(path, headers=author, json=data)).status_code == 201
    ref.source_revision_id = uuid4()
    assert (await client.post(path + "/preview", headers=author, json=target)).status_code == 422
    received = (await client.get(path, headers=reviewer)).json()[0]
    assert received["evidence"] == {**frozen, "focus": "timeframe"}
    assert received["proposal"] == data["proposal"]


@pytest.mark.asyncio
async def test_draft_private_until_exact_version_sent(graph_case, db_session):
    client, author, reviewer, other, review, owner_id = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    inbox = URL + "/requests"
    path = inbox + "/drafts"
    target = dict(entity_id=body["entity_id"], pin=body["pins"][1])
    preview = (await client.post(inbox + "/preview", headers=author, json=target)).json()
    data = dict(
        **target, fingerprint=preview["fingerprint"], reason="Check timing", proposal="First"
    )
    assert (await client.get(path)).status_code == 401
    to = dict(reviewer_id=review["reviewer_id"])
    for patch in [to, dict(reason=" "), dict(fingerprint="0" * 64), dict(focus="timeframe")]:
        result = await client.post(path, headers=author, json={**data, **patch})
        assert result.status_code == 422
    saved = await client.post(path, headers=author, json=data)
    assert saved.status_code == 201 and "no-store" in saved.headers["cache-control"]
    first = saved.json()
    assert first["evidence"] == preview["evidence"] and first["number"] == 1
    same = {"revision": target["pin"]["revision"]}
    other_revision = {"revision": body["pins"][0]["revision"]}
    assert (await client.get(path, headers=author, params=same)).json() == [first]
    assert (await client.get(path, headers=reviewer, params=same)).json() == []
    assert (await client.get(path, headers=author, params=other_revision)).json() == []
    assert (await client.post(path, headers=author, json=data)).status_code == 409
    assert (await client.get(inbox, headers=author)).json() == []
    history = f"{path}/{first['draft_id']}/history"
    old = f"{path}/{first['id']}"
    edited = dict(data, previous_id=first["id"], proposal="Last visit")
    for actor in [reviewer, other]:
        assert (await client.get(path, headers=actor)).json() == []
        assert (await client.get(history, headers=actor)).json() == []
        assert (await client.get(inbox, headers=actor)).json() == []
        assert (await client.post(path, headers=actor, json=edited)).status_code == 404
        assert (await client.post(old + "/send", headers=actor, json=to)).status_code == 404
        assert (await client.post(old + "/archive", headers=actor)).status_code == 404
    second = (await client.post(path, headers=author, json=edited)).json()
    assert second["number"] == 2 and second["draft_id"] == first["draft_id"]
    assert (await client.post(path, headers=author, json=edited)).status_code == 409
    assert (await client.post(old + "/send", headers=author, json=to)).status_code == 409
    assert (await client.get(path, headers=author)).json() == [second]
    send = f"{path}/{second['id']}/send"
    for patch in [dict(reviewer_id=owner_id), dict(reason="forged"), dict(proposal="changed")]:
        assert (await client.post(send, headers=author, json={**to, **patch})).status_code == 422
    sent = await client.post(send, headers=author, json=to)
    assert sent.status_code == 201 and sent.json()["proposal"] == "Last visit"
    assert (await client.post(send, headers=author, json=to)).status_code == 409
    assert (await client.get(path, headers=author)).json() == []
    assert (await client.get(history, headers=author)).json() == [second, first]
    assert (await client.get(history, headers=reviewer)).json() == []
    received = (await client.get(inbox, headers=reviewer)).json()
    assert received == [{**sent.json(), "received": True}]
    assert sent.json()["evidence"] == first["evidence"] and first["id"] not in sent.text


@pytest.mark.asyncio
async def test_changed_evidence_blocks_draft_send_without_losing_text(graph_case, db_session):
    client, author, reviewer, _, review, _ = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    inbox = URL + "/requests"
    path = inbox + "/drafts"
    target = dict(entity_id=body["entity_id"], pin=body["pins"][1])
    preview = (await client.post(inbox + "/preview", headers=author, json=target)).json()
    data = dict(**target, fingerprint=preview["fingerprint"], reason="Check timing")
    draft = (await client.post(path, headers=author, json=data)).json()
    source = await db_session.get(SourceRevision, UUID(draft["evidence"]["source_revision"]))
    source.title = "Updated edition"
    await db_session.commit()
    item = f"{path}/{draft['id']}"
    assert (
        await client.post(path, headers=author, json=dict(data, previous_id=draft["id"]))
    ).status_code == 422
    failed = await client.post(
        item + "/send", headers=author, json={"reviewer_id": review["reviewer_id"]}
    )
    assert failed.status_code == 422
    assert (await client.get(path, headers=author)).json() == [draft]
    assert (await client.get(inbox, headers=reviewer)).json() == []
    assert (await client.post(item + "/archive", headers=author)).status_code == 204
    assert (await client.get(path, headers=author)).json() == []
    assert (await client.post(item + "/archive", headers=author)).status_code == 409


@pytest.mark.asyncio
async def test_named_review_is_bound_to_one_revision(graph_case, db_session):
    client, owner, reviewer, other, submission, owner_id = await _submit_case(
        graph_case, db_session
    )
    assert (await client.get(REVIEWS)).status_code == 401
    assert (await client.post(REVIEWS, headers=other, json=submission)).status_code == 404
    for patch in (
        dict(reviewer_id=owner_id),
        dict(question=" "),
        dict(pins=[]),
        dict(reviewer_id=str(uuid4())),
    ):
        assert (
            await client.post(REVIEWS, headers=owner, json={**submission, **patch})
        ).status_code == 422
    sent = await client.post(REVIEWS, headers=owner, json=submission)
    assert sent.status_code == 201, sent.text
    assert not sent.json()["changed"]
    assert sent.headers["cache-control"] == "private, no-store"
    path = REVIEWS + "/" + sent.json()["id"]
    assert (await client.post(REVIEWS, headers=owner, json=submission)).status_code == 409
    assert (await client.get(REVIEWS, headers=other)).json() == []
    assert (await client.get(path, headers=other)).status_code == 404
    versions = URL + "/" + submission["graph_id"] + "/versions"
    assert (await client.get(versions, headers=reviewer)).status_code == 404
    newer = dict(expected_version=1, based_on=1, pins=graph_case[2]["pins"])
    assert (await client.post(versions, headers=owner, json=newer)).status_code == 201
    read = (await client.get(path, headers=reviewer)).json()
    assert read["received"] and read["version"] == sent.json()["version"]
    assert read["version"]["count"] == 1
    command = {"action": "revise", "reason": " Include the second result "}
    for actor in (owner, other):
        assert (
            await client.post(path + "/decision", headers=actor, json=command)
        ).status_code == 404
    for patch in (dict(reason=" "), dict(action="publish"), dict(actor_id=owner_id)):
        assert (
            await client.post(path + "/decision", headers=reviewer, json={**command, **patch})
        ).status_code == 422
    response = await client.post(path + "/decision", headers=reviewer, json=command)
    assert response.status_code == 201
    assert response.json()["decision"]["actor_id"] == submission["reviewer_id"]
    assert (
        await client.post(path + "/decision", headers=reviewer, json=command)
    ).status_code == 409
    assert (await client.get(path, headers=owner)).json()["decision"][
        "reason"
    ] == "Include the second result"
    again = await client.post(REVIEWS, headers=owner, json={**submission, "number": 2})
    assert again.status_code == 201
    new_path = REVIEWS + "/" + again.json()["id"]
    approval = await client.post(
        new_path + "/decision",
        headers=reviewer,
        json={"action": "ready", "reason": "Both results represented"},
    )
    assert approval.status_code == 201
    inbox = (await client.get(REVIEWS, headers=owner)).json()
    assert {(r["version"]["number"], r["action"]) for r in inbox} == {(1, "revise"), (2, "ready")}
    assert all(not r["received"] and "pins" not in r["version"] for r in inbox)


@pytest.mark.asyncio
@pytest.mark.parametrize("index", [0, 1])
async def test_changed_included_or_omitted_source_blocks_clearance(graph_case, db_session, index):
    client, owner, reviewer, _, submission, _ = await _submit_case(graph_case, db_session)
    sent = await client.post(REVIEWS, headers=owner, json=submission)
    path = REVIEWS + "/" + sent.json()["id"]
    await SourceService(db_session).update(
        UUID(graph_case[2]["pins"][index]["source"]),
        SourceWrite(kind="study", title="Revised", url=f"https://example.org/{index}"),
    )
    assert (await client.get(path, headers=reviewer)).json()["changed"]
    for action, expected in [("ready", 422), ("revise", 201)]:
        result = await client.post(
            path + "/decision", headers=reviewer, json=dict(action=action, reason="New evidence")
        )
        assert result.status_code == expected


async def _flag(graph_case, db_session, monkeypatch, index=0):
    body = graph_case[2]
    reading = await InferenceService(db_session).infer_for_entity(UUID(body["entity_id"]))
    relation = next(
        r
        for r in reading.relations_by_kind["treats"]
        if str(r.id) == body["pins"][index]["relation"]
    )
    source = await db_session.scalar(
        sa.select(SourceRevision).where(SourceRevision.source_id == relation.source_id)
    )
    key = publication_passages.finding_key(relation)
    entry = next(
        e for e in publication_passages.catalogue().values() if e.passage.assessment == "conflict"
    )
    entry = entry.model_copy(
        update=dict(
            publication_url=source.url, title=source.title, year=source.year, finding_sha256=key
        ),
        deep=True,
    )
    monkeypatch.setattr(publication_passages, "catalogue", lambda: {(source.url, key): entry})
    return entry, relation, source


@pytest.mark.asyncio
@pytest.mark.parametrize("index", [0, 1])
async def test_passage_conflict_and_reassessment(graph_case, db_session, monkeypatch, index):
    client, owner, reviewer, _, submission, _ = await _submit_case(graph_case, db_session)
    entry, relation, source = await _flag(graph_case, db_session, monkeypatch, index)
    key = entry.finding_sha256
    modified = relation.model_copy(deep=True)
    modified.roles.reverse()
    assert publication_passages.finding_key(modified) == key
    modified.roles[0].role_type = "comparator"
    paraphrase = relation.model_copy(update={"evidence_context": {"outcome": "different"}})
    await publication_passages.attach_passages(db_session, [modified, paraphrase])
    assert modified.passage is None and paraphrase.passage is None
    entry.title = "Wrong article"
    await publication_passages.attach_passages(db_session, [relation])
    assert relation.passage is None
    entry.title = source.title
    await publication_passages.attach_passages(db_session, [relation])
    assert relation.passage.source_revision_id == source.id
    assert relation.passage.relation_revision_id == relation.roles[0].relation_revision_id
    sent = await client.post(REVIEWS, headers=owner, json=submission)
    assert sent.json()["passage_hold"] is (index == 0)
    path = REVIEWS + "/" + sent.json()["id"]
    ready = dict(action="ready", reason="Checked")
    if index == 0:
        assert (
            await client.post(path + "/decision", headers=reviewer, json=ready)
        ).status_code == 422
        assert (
            await client.post(
                path + "/decision",
                headers=reviewer,
                json=dict(action="revise", reason="Check subgroup"),
            )
        ).status_code == 201
    else:
        assert (
            await client.post(path + "/decision", headers=reviewer, json=ready)
        ).status_code == 201
    entry.passage.note["en"] = "Revised interpretation"
    detail = (await client.get(path, headers=reviewer)).json()
    assert detail["changed"] and detail["decision"]["action"] == (
        "revise" if index == 0 else "ready"
    )


@pytest.mark.asyncio
@pytest.mark.parametrize("case", ["approve", "revise", "stale", "advanced"])
async def test_private_correction(graph_case, db_session, monkeypatch, case):
    client, owner, reviewer, other, submission, _ = await _submit_case(graph_case, db_session)
    entry, relation, _ = await _flag(graph_case, db_session, monkeypatch)
    first = (await client.post(REVIEWS, headers=owner, json=submission)).json()
    path = REVIEWS + "/" + first["id"]
    proposal = dict(relation=str(relation.id), wording="No clear improvement in this subgroup")

    async def correct(headers, *items, expected=422, route=path):
        res = await client.post(route + "/corrections", headers=headers, json=dict(items=items))
        assert res.status_code == expected, res.text
        return res.json()

    await correct(owner, proposal, expected=409)
    ask = dict(action="revise", reason="Check subgroup")
    assert (await client.post(path + "/decision", headers=reviewer, json=ask)).status_code == 201
    assert (await client.get(path, headers=owner)).json()["can_correct"]
    assert not (await client.get(path, headers=reviewer)).json()["can_correct"]
    await correct(reviewer, proposal, expected=404)
    await correct(other, proposal, expected=404)
    await correct(owner, proposal, proposal)
    await correct(owner, dict(proposal, relation=graph_case[2]["pins"][1]["relation"]))
    await correct(owner, dict(proposal, wording="  "))
    await correct(owner, dict(proposal, wording="Improved sleep"))
    await correct(owner, dict(proposal, original="Invented"))
    versions = URL + "/" + submission["graph_id"] + "/versions"
    if case == "stale":
        entry.passage.note["fr"] = "Changed"
        await correct(owner, proposal)
        assert len((await client.get(versions, headers=owner)).json()) == 1
        return
    if case == "advanced":
        data = dict(expected_version=1, based_on=1, pins=graph_case[2]["pins"])
        assert (await client.post(versions, headers=owner, json=data)).status_code == 201
        await correct(owner, proposal, expected=409)
        return
    second = await correct(owner, proposal, expected=201)
    await correct(owner, proposal, expected=409)
    new = REVIEWS + "/" + second["id"]
    assert (await client.get(new, headers=other)).status_code == 404
    assert second["reviewer_id"] == first["reviewer_id"]
    assert second["version"]["number"] == 2 and second["version"]["based_on"] == 1
    assert second["version"]["pins"] == first["version"]["pins"]
    assert second["decision"] is None and not second["passage_hold"]
    initial = (await client.get(path, headers=owner)).json()
    assert initial["resubmitted_id"] == second["id"] and not initial["can_correct"]
    assert initial["decision"]["reason"] == ask["reason"] and initial["passage_hold"]
    detail = (await client.get(new, headers=reviewer)).json()
    assert detail["correction"]["parent_id"] == first["id"]
    item = detail["correction"]["items"][0]
    assert item["passage"]["excerpt"] == entry.passage.excerpt
    assert item["original"] == "Improved sleep" and item["wording"] == proposal["wording"]
    ready = dict(action="ready", reason="Checked subgroup")
    assert (await client.post(new + "/decision", headers=reviewer, json=ready)).status_code == 422
    if case == "revise":
        assert (await client.post(new + "/decision", headers=reviewer, json=ask)).status_code == 201
        await correct(owner, proposal, route=new)
        third = await correct(
            owner, dict(proposal, wording="Updated reading"), route=new, expected=201
        )
        assert third["correction"]["parent_id"] == second["id"]
        assert third["version"]["number"] == 3
        return
    ready["accept_correction_for"] = first["id"]
    assert (await client.post(new + "/decision", headers=owner, json=ready)).status_code == 404
    assert (await client.post(new + "/decision", headers=reviewer, json=ready)).status_code == 201
    assert (await client.post(new + "/cards", headers=owner, json=CARD)).status_code == 201
    public = await RelationService(db_session).get(relation.id)
    assert public.evidence_context["assertion_text"] == "Improved sleep"
    assert public.passage.assessment == "conflict"
    entry.passage.note["en"] = "New evidence"
    assert (await client.get(new, headers=owner)).json()["changed"]
    assert (await client.post(new + "/cards", headers=owner, json=CARD)).status_code == 422


CARD = dict(
    action="save",
    previous=None,
    question="How was sleep assessed?",
    scope="Study population",
    wording="According to the selected report, sleep was assessed.",
    limits="One source.",
)


PUBLIC = "/api/physician/publications?entry="


@pytest.mark.parametrize("entry", ["diagnosis", "treatment", "referral", "followup"])
async def test_publish_is_deliberate_and_revision_bound(graph_case, db_session, entry):
    client, owner, reviewer, other, submission, _ = await _submit_case(graph_case, db_session)
    sent = await client.post(REVIEWS, headers=owner, json=submission)
    root = REVIEWS + "/" + sent.json()["id"]
    path = root + "/cards"
    await client.post(
        root + "/decision", headers=reviewer, json=dict(action="ready", reason="Private clearance")
    )
    draft = (await client.post(path, headers=owner, json=CARD)).json()["cards"][0]
    publish = dict(action="publish", draft_id=draft["id"], entry=entry, replaces=None)
    assert (await client.get(PUBLIC + entry)).json() == []
    assert (await client.post(path, json=publish)).status_code == 401
    for who in [reviewer, other]:
        assert (await client.post(path, headers=who, json=publish)).status_code == 404
    for patch in [dict(human_confirmed=True), dict(entry="other"), dict(wording="Substitute")]:
        assert (
            await client.post(path, headers=owner, json={**publish, **patch})
        ).status_code == 422
    published = await client.post(path, headers=owner, json=publish)
    assert published.status_code == 201, published.text
    ref = published.json()["publication"]
    assert (await client.post(path, headers=owner, json=publish)).status_code == 409
    response = await client.get(PUBLIC + entry)
    assert response.headers["cache-control"] == "no-store"
    [visible] = response.json()
    topic_url = "/api/physician/publications?topic=" + visible["topic"]
    assert (await client.get(topic_url)).json() == [visible]
    assert (await client.get(topic_url + "&entry=" + entry)).status_code == 422
    assert (await client.get("/api/physician/publications")).status_code == 422
    assert (await client.get("/api/physician/publications?topic=" + str(uuid4()))).json() == []
    assert (
        visible["id"] == ref["id"]
        and visible["origin"] == "author"
        and visible["validated_at"] is None
    )
    assert visible["wording"] == CARD["wording"] and visible["omitted"] == 1
    assert visible["omitted_directions"] == ["supports"]
    assert visible["evidence"][0]["relation"] == graph_case[2]["pins"][0]["relation"]
    for secret in [
        "Private clearance",
        "Review omissions",
        "Sleep review",
        submission["reviewer_id"],
        submission["graph_id"],
        draft["id"],
        "author_id",
        "notes",
        "reason",
    ]:
        assert secret not in response.text
    submit = dict(action="submit", draft_id=draft["id"])
    await client.post(path, headers=owner, json=submit)
    opinion = dict(action="approve", draft_id=draft["id"], reason="Unattested editorial check")
    assert (await client.post(path, headers=reviewer, json=opinion)).status_code == 201
    assert (await client.get(PUBLIC + entry)).json()[0]["validated_at"] is None
    second = (
        await client.post(
            path, headers=owner, json=dict(CARD, previous=draft["id"], wording="Private update")
        )
    ).json()
    assert second["publication"] == ref
    assert "Private update" not in (await client.get(PUBLIC + entry)).text
    assert (
        await client.post(path, headers=owner, json={**publish, "replaces": ref["id"]})
    ).status_code == 409
    withdraw = dict(action="withdraw", publication_id=ref["id"])
    assert (await client.post(path, headers=other, json=withdraw)).status_code == 404
    assert (await client.post(path, headers=owner, json=withdraw)).status_code == 201
    assert (await client.get(PUBLIC + entry)).json() == []


async def test_private_ai_preparation_tracks_real_graph_and_edited_card(
    graph_case, db_session, monkeypatch
):
    client, owner, reviewer, _, submission, _ = await _submit_case(graph_case, db_session)
    url = f"{URL}/{submission['graph_id']}/versions/1/preparation"
    command = {"language": "fr", "question": "Quels effets sur le sommeil ?"}
    provider = AsyncMock()
    monkeypatch.setattr(physician_preparation, "get_llm_provider", lambda: provider)
    assert (await client.get(url)).status_code == 401
    assert (await client.get(url, headers=reviewer)).status_code == 404
    assert (await client.post(url, headers=owner, json=command)).json()["issue"] == "missing"
    entry, relation, source = await _flag(graph_case, db_session, monkeypatch)
    assert (await client.post(url, headers=owner, json=command)).json()["issue"] == "conflict"
    provider.generate.assert_not_called()
    entry.passage.assessment = "located"
    entry.passage.excerpt = "Improvement in sleep was reported."
    entry.passage.note = {"en": "Sleep", "fr": "Sommeil"}
    raw = json.dumps(
        dict(
            entry="treatment",
            scope="Exercice",
            limits="Un seul extrait.",
            findings=[dict(index=1, wording="Sommeil amélioré.", quote="Improvement in sleep")],
        )
    )
    provider.generate.return_value = LLMResponse(content=raw, model="test-model", usage={})
    result = await client.post(url, headers=owner, json=command)
    assert result.status_code == 200 and result.headers["cache-control"] == "private, no-store"
    run = result.json()
    assert run["omitted"] == 1
    assert "original" not in run
    record = await db_session.get(PhysicianRun, UUID(run["run_id"]))
    assert record.original == raw and record.model == "test-model"
    citation = run["proposal"]["citations"][0]
    assert citation["relation"] == str(relation.id) and citation["source_revision"] == str(
        source.id
    )
    assert "Sleep review" not in provider.generate.call_args.kwargs["prompt"]
    assert (await client.get(url, headers=owner)).json() == run
    provider.generate.assert_awaited_once()
    sent = await client.post(REVIEWS, headers=owner, json=submission)
    path = REVIEWS + "/" + sent.json()["id"]
    assert (await client.get(url, headers=reviewer)).status_code == 404
    card = dict(
        run["proposal"]["card"],
        action="save",
        previous=None,
        ai_run_id=run["run_id"],
        wording="Texte modifié",
    )
    assert (await client.post(path + "/cards", headers=owner, json=card)).status_code == 409
    await client.post(
        path + "/decision", headers=reviewer, json=dict(action="ready", reason="Checked")
    )
    forged = dict(card, ai_run_id=str(uuid4()))
    assert (await client.post(path + "/cards", headers=owner, json=forged)).status_code == 422
    saved = (await client.post(path + "/cards", headers=owner, json=card)).json()["cards"][0]
    assert saved["wording"] == "Texte modifié" and saved["ai_run_id"] == run["run_id"]
    assert record.proposal["card"]["wording"] == "Sommeil amélioré."
    assert saved["suggested_entry"] == "treatment"
    cards = path + "/cards"
    publish = dict(action="publish", draft_id=saved["id"], entry="treatment", replaces=None)
    assert (await client.post(cards, headers=owner, json=publish)).status_code == 201
    response = await client.get(PUBLIC + "treatment")
    [public] = response.json()
    assert public["origin"] == "ai" and public["model"] == "test-model"
    assert not public["validated_at"] and public["wording"] == "Texte modifié"
    assert public["evidence"][0]["passage"]["excerpt"] == entry.passage.excerpt
    assert run["run_id"] not in response.text and "Sommeil amélioré." not in response.text
    submit = dict(action="submit", draft_id=saved["id"])
    approve = dict(
        action="approve", draft_id=saved["id"], reason="Private human review", human_confirmed=True
    )
    assert (await client.post(cards, headers=reviewer, json=approve)).status_code == 409
    assert (await client.post(cards, headers=owner, json=submit)).status_code == 201
    assert (await client.post(cards, headers=owner, json=approve)).status_code == 404
    assert (await client.post(cards, headers=reviewer, json=approve)).status_code == 201
    assert (await client.get(PUBLIC + "treatment")).json()[0]["validated_at"]
    edit = dict(CARD, previous=saved["id"], wording="New wording")
    second = (await client.post(cards, headers=owner, json=edit)).json()["cards"][0]
    assert second["ai_run_id"] == run["run_id"]
    replace = dict(publish, entry="followup", draft_id=second["id"], replaces=public["id"])
    assert (await client.post(cards, headers=owner, json=replace)).status_code == 201
    assert (await client.get(PUBLIC + "treatment")).json() == []
    [new] = (await client.get(PUBLIC + "followup")).json()
    assert new["origin"] == "ai" and new["validated_at"] is None and new["number"] == 2
    assert (
        await client.post(cards, headers=owner, json=dict(submit, draft_id=second["id"]))
    ).status_code == 201
    revise = dict(action="revise", draft_id=second["id"], reason="Review again")
    assert (await client.post(cards, headers=reviewer, json=revise)).status_code == 201
    assert (await client.get(PUBLIC + "followup")).json() == []
    third = (
        await client.post(cards, headers=owner, json=dict(card, previous=second["id"]))
    ).json()["cards"][0]
    last = (
        await client.post(cards, headers=owner, json=dict(publish, draft_id=third["id"]))
    ).json()["publication"]
    await SourceService(db_session).update(
        UUID(graph_case[2]["pins"][1]["source"]),
        SourceWrite(kind="study", title="Revised", url="https://example.org/revised"),
    )
    stale = (await client.get(url, headers=owner)).json()
    assert stale["issue"] == "changed" and stale["proposal"] is None
    assert (await client.get(PUBLIC + "treatment")).json() == []
    assert (
        await client.post(
            cards, headers=owner, json=dict(action="withdraw", publication_id=last["id"])
        )
    ).status_code == 201


async def test_publication_creates_private_graph_from_checked_source(
    graph_case, db_session, monkeypatch
):
    client, (owner, other), body = graph_case
    entry, relation, source = await _flag(graph_case, db_session, monkeypatch)
    path = f"{URL}/publications/{relation.source_id}/preparation"
    assert (await client.get(path)).status_code == 401
    conflict = (await client.get(path, headers=owner)).json()
    assert conflict["conflicts"] == 1 and not conflict["topics"]
    entry.passage.assessment = "located"
    entry.passage.excerpt = "Exercise improved sleep at four weeks compared with the control."
    plan = (await client.get(path, headers=owner)).json()
    assert plan["passages"] == 1 and plan["abstracts"] == 0
    assert plan["topics"] == [{"id": body["entity_id"], "label": "exercise", "count": 1}]
    request = dict(
        topic=body["entity_id"],
        fingerprint=plan["fingerprint"],
        language="fr",
        question="Quel effet ?",
    )
    provider = AsyncMock()
    monkeypatch.setattr(physician_preparation, "get_llm_provider", lambda: provider)
    stale = dict(request, fingerprint=conflict["fingerprint"])
    assert (await client.post(path, headers=owner, json=stale)).status_code == 422
    provider.generate.assert_not_called()
    provider.generate.side_effect = LLMError("Offline")
    assert (await client.post(path, headers=owner, json=request)).status_code == 503
    assert (await client.get(URL, headers=owner)).json() == []
    provider.generate.side_effect = None
    raw = json.dumps(
        dict(
            entry="treatment",
            scope="Sommeil",
            limits="Un essai",
            findings=[
                dict(
                    index=1,
                    wording="Amélioration rapportée.",
                    condition="À quatre semaines.",
                    alternative=None,
                    quote=entry.passage.excerpt,
                )
            ],
        )
    )
    provider.generate.return_value = LLMResponse(content=raw, model="test", usage={})
    created = await client.post(path, headers=owner, json=request)
    assert created.status_code == 201, created.text
    snapshot = created.json()
    assert snapshot["pins"] == [body["pins"][0]]
    url = f"{URL}/{snapshot['graph_id']}/versions/1/preparation"
    assert (await client.get(url, headers=other)).status_code == 404
    draft = (await client.get(url, headers=owner)).json()
    assert draft["proposal"]["card"]["wording"].endswith("À quatre semaines.")
    assert draft["proposal"]["citations"][0]["excerpt"] == entry.passage.excerpt
    assert draft["proposal"]["citations"][0]["scope_note"] == entry.passage.note["fr"]
    prompt = provider.generate.call_args.kwargs["prompt"]
    [item] = json.loads(prompt.splitlines()[-1])["passages"]
    assert item["source_kind"] == "document passage" and item["location"] == entry.passage.locator
    assert draft["proposal"]["citations"][0]["source_revision"] == str(source.id)
    assert "fingerprint" not in provider.generate.call_args.kwargs["prompt"]


async def test_publication_drift_while_generating_does_not_create_graph(
    graph_case, db_session, monkeypatch
):
    client, (owner, _), _ = graph_case
    entry, relation, _ = await _flag(graph_case, db_session, monkeypatch)
    entry.passage.assessment = "located"
    path = f"{URL}/publications/{relation.source_id}/preparation"
    plan = (await client.get(path, headers=owner)).json()
    request = dict(
        topic=plan["topics"][0]["id"],
        fingerprint=plan["fingerprint"],
        language="fr",
        question="Quel effet ?",
    )
    provider = AsyncMock()

    async def change_edition(**kwargs):
        entry.passage.excerpt = "This is a different edition."
        return LLMResponse(content="{}", model="test", usage={})

    provider.generate.side_effect = change_edition
    monkeypatch.setattr(physician_preparation, "get_llm_provider", lambda: provider)
    assert (await client.post(path, headers=owner, json=request)).status_code == 422
    provider.generate.assert_awaited_once()
    assert (await client.get(URL, headers=owner)).json() == []


@pytest.mark.parametrize("kind", ["abstract", "pdf", "txt", "web"])
async def test_publication_requires_exact_span_and_explicit_save(
    graph_case, db_session, monkeypatch, kind
):
    from app.api import document_extraction_dependencies
    from app.llm.schemas import ExtractedEntity, ExtractedRelation
    from app.models.staged_extraction import StagedExtraction
    from app.services.document_extraction_discovery import create_source_from_pubmed_article
    from app.services.document_extraction_processing import (
        BatchExtractionOrchestrator,
        ValidationResult,
    )
    from app.services.pubmed_fetcher import PubMedArticle

    client, (owner, _), _ = graph_case
    monkeypatch.setattr(document_extraction_dependencies, "is_llm_available", lambda: True)
    quote = "The difference in sleep between exercise and control was small after four weeks."
    article = PubMedArticle(
        pmid="123",
        title="Sleep report",
        authors=[],
        journal=None,
        year=2024,
        doi=None,
        url="https://pubmed.ncbi.nlm.nih.gov/123/",
        abstract=quote,
        full_text="Sleep report" + HEADER + quote,
    )
    actor = UUID(decode_access_token_payload(owner["Authorization"].split()[1])["sub"])
    original = quote
    if kind == "abstract":
        sid = await create_source_from_pubmed_article(
            db_session, article=article, user_id=actor, trust_level=0.7
        )
    else:
        sources = SourceService(db_session)
        sid = (
            await sources.create(
                SourceWrite(kind="study", title="Sleep", url="https://example.org/study")
            )
        ).id
        empty = (await client.get(f"{URL}/publications/{sid}/preparation", headers=owner)).json()
        assert empty["can_attach"] and not empty["extract_revision"]
        original = (
            "Introduction. "
            + quote.replace("between exercise", "between\nexercise")
            + " Other text."
        )
        await sources.add_document_to_source(
            source_id=sid,
            document_text=original,
            document_format="pdf" if kind == "pdf" else "txt",
            document_file_name="web_content.txt" if kind == "web" else f"study.{kind}",
            user_id=actor,
        )
    path = f"{URL}/publications/{sid}/preparation"
    plan = (await client.get(path, headers=owner)).json()
    assert plan["extract_kind"] == kind and not plan["can_attach"]
    revision = plan["extract_revision"]
    assert revision and not plan["topics"]
    extraction = path + "/extraction/" + revision
    entities = [
        ExtractedEntity(slug=s, text_span=s, category="other", confidence="high")
        for s in ["exercise", "sleep"]
    ]
    relations = [
        ExtractedRelation(
            relation_type="treats",
            confidence="high",
            roles=[
                dict(entity_slug="exercise", role_type="agent"),
                dict(entity_slug="sleep", role_type="target"),
            ],
            text_span=span,
            evidence_context=dict(
                statement_kind="finding",
                finding_polarity=polarity,
                assertion_text="Model paraphrase",
            ),
            notes=quote,
        )
        for span, polarity in [
            (quote.replace("small", "large"), "contradicts"),
            (quote, "supports"),
        ]
    ]
    good = ValidationResult(
        is_valid=True, confidence_adjustment=1.0, validation_score=1.0, flags=[]
    )
    extract = AsyncMock(return_value=(entities, relations, [good] * 2, [good] * 2))
    monkeypatch.setattr(
        BatchExtractionOrchestrator, "extract_batch_with_validation_results", extract
    )
    assert (await client.post(extraction)).status_code in (401, 403)
    assert (
        await client.post(path + "/extraction/" + str(uuid4()), headers=owner)
    ).status_code == 422
    extract.assert_not_called()
    response = await client.post(extraction, headers=owner)
    assert response.status_code == 200, response.text
    assert extract.call_args.kwargs["text"] == original
    preview = response.json()["preview"]
    assert response.json()["omitted"] == 1
    assert preview["relation_count"] == 1
    assert preview["relations"][0]["evidence_context"]["assertion_text"] == quote
    assert not (await client.get(path, headers=owner)).json()["topics"]
    save = dict(
        entities_to_create=[],
        relations_to_create=preview["relations"],
        entity_links={
            m["extracted_slug"]: m["matched_entity_id"] for m in preview["link_suggestions"]
        },
        expected_source_revision=revision,
    )
    save_url = f"/api/sources/{sid}/save-extraction"
    assert (
        await client.post(
            save_url, headers=owner, json=dict(save, expected_source_revision=str(uuid4()))
        )
    ).status_code == 400
    edited = json.loads(json.dumps(save))
    edited["relations_to_create"][0]["evidence_context"]["assertion_text"] = "Edited wording."
    assert (await client.post(save_url, headers=owner, json=edited)).status_code == 400
    saved = await client.post(save_url, headers=owner, json=save)
    assert saved.status_code == 200, saved.text
    assert saved.json()["relations_created"] == 1
    assert (await client.post(save_url, headers=owner, json=save)).status_code == 400
    staged = (
        await db_session.scalars(
            sa.select(StagedExtraction).where(
                StagedExtraction.source_id == sid,
                StagedExtraction.materialized_relation_id.is_not(None),
            )
        )
    ).all()
    assert len(staged) == 1
    assert staged[0].extraction_data["evidence_context"]["assertion_text"] == "Model paraphrase"
    updated = (await client.get(path, headers=owner)).json()
    assert not updated["extract_revision"] and updated["topics"]
    assert updated["abstracts"] == int(kind == "abstract")
    assert updated["documents"] == int(kind != "abstract")
    assert (await client.post(extraction, headers=owner)).status_code == 422
    extract.assert_called_once()
    if kind != "abstract":
        provider = AsyncMock()
        monkeypatch.setattr(physician_preparation, "get_llm_provider", lambda: provider)
        provider.generate.return_value = LLMResponse(
            content=json.dumps(
                dict(
                    entry="followup",
                    scope="Study",
                    limits="One result",
                    findings=[
                        dict(
                            index=1,
                            wording="Small difference.",
                            quote="between exercise and control",
                        )
                    ],
                )
            ),
            model="test",
            usage={},
        )
        command = dict(
            topic=updated["topics"][0]["id"],
            fingerprint=updated["fingerprint"],
            language="en",
            question="Which findings?",
        )
        result = await client.post(path, headers=owner, json=command)
        assert result.status_code == 201, result.text
        prompt = provider.generate.call_args.kwargs["prompt"]
        assert quote in prompt and "Other text" not in prompt and "Model paraphrase" not in prompt
        url = f"{URL}/{result.json()['graph_id']}/versions/1/preparation"
        draft = (await client.get(url, headers=owner)).json()
        assert draft["document_only"] and not draft["abstract_only"]
        [citation] = draft["proposal"]["citations"]
        assert citation["origin"] == "document" and citation["source_revision"] == revision
        doc = citation["document"]
        assert original[doc["start"] : doc["end"]] == doc["excerpt"]
        assert "between\nexercise" in doc["excerpt"] and doc["kind"] == kind
        assert citation["url"].startswith(f"/sources/{sid}#relation-")
        # Even a same-ID text change must invalidate the restored run and stale plan.
        await db_session.execute(
            sa.update(SourceRevision)
            .where(SourceRevision.id == UUID(revision))
            .values(document_text=original + " Added.")
        )
        await db_session.commit()
        assert (await client.get(url, headers=owner)).json()["issue"] == "changed"
        assert (await client.post(path, headers=owner, json=command)).status_code == 422
        provider.generate.assert_awaited_once()


async def test_imported_abstract_stays_private_and_never_uses_notes(
    graph_case, db_session, monkeypatch
):
    client, (owner, reviewer), body = graph_case
    pin = body["pins"][0]
    revision = await db_session.get(RelationRevision, UUID(pin["revision"]))
    source = await db_session.scalar(
        sa.select(SourceRevision).where(SourceRevision.source_id == UUID(pin["source"]))
    )
    quote = "The difference between the two groups was small after four weeks."
    revision.scope = build_relation_context_payload(
        scope=None, evidence_context={"assertion_text": quote}
    )
    source.source_metadata = {
        "source": "pubmed",
        "pmid": "123",
        "import_method": "pubmed_api",
        "imported_via": "bulk_import",
    }
    source.url = "https://pubmed.ncbi.nlm.nih.gov/123/"
    source.document_format = "txt"
    source.document_file_name = "pubmed_123.txt"
    source.document_text = source.title + HEADER + "Other text. " + quote
    await db_session.commit()
    path = f"{URL}/publications/{source.source_id}/preparation"
    plan = (await client.get(path, headers=owner)).json()
    assert plan["abstracts"] == 1 and plan["passages"] == 0
    provider = AsyncMock()
    monkeypatch.setattr(physician_preparation, "get_llm_provider", lambda: provider)
    provider.generate.return_value = LLMResponse(
        content=json.dumps(
            dict(
                entry="followup",
                scope="Adults",
                limits="Abstract",
                findings=[dict(index=1, wording="Small difference.", quote=quote)],
            )
        ),
        model="test",
        usage={},
    )
    request = dict(
        topic=body["entity_id"],
        fingerprint=plan["fingerprint"],
        language="en",
        question="At four weeks?",
    )
    snapshot = (await client.post(path, headers=owner, json=request)).json()
    assert "Other text" not in provider.generate.call_args.kwargs["prompt"]
    url = f"{URL}/{snapshot['graph_id']}/versions/1/preparation"
    draft = (await client.get(url, headers=owner)).json()
    assert draft["abstract_only"] and draft["proposal"]["citations"][0]["origin"] == "abstract"
    assert draft["proposal"]["citations"][0]["excerpt"] == quote
    prompt = provider.generate.call_args.kwargs["prompt"]
    assert json.loads(prompt.splitlines()[-1])["passages"][0]["source_kind"] == "abstract"
    reviewer_id = decode_access_token_payload(reviewer["Authorization"].split()[1])["sub"]
    review = (
        await client.post(
            REVIEWS,
            headers=owner,
            json=dict(
                graph_id=snapshot["graph_id"],
                number=1,
                reviewer_id=reviewer_id,
                question="Check evidence",
            ),
        )
    ).json()
    review_url = REVIEWS + "/" + review["id"]
    assert (
        await client.post(
            review_url + "/decision", headers=reviewer, json=dict(action="ready", reason="Checked")
        )
    ).status_code == 201
    assert (
        await client.post(
            review_url + "/cards", headers=owner, json=dict(CARD, ai_run_id=draft["run_id"])
        )
    ).status_code == 422
    source.document_text = source.title + HEADER + "Other text."
    await db_session.commit()
    assert (await client.get(url, headers=owner)).json()["issue"] == "missing"
    assert (await client.get(path, headers=owner)).json()["missing"] == 1


async def test_ai_unlocated_quote_is_held(graph_case, db_session, monkeypatch):
    client, owner, _, _, submission, _ = await _submit_case(graph_case, db_session)
    entry, _, _ = await _flag(graph_case, db_session, monkeypatch)
    entry.passage.assessment = "located"
    provider = AsyncMock()
    monkeypatch.setattr(physician_preparation, "get_llm_provider", lambda: provider)
    raw = json.dumps(
        dict(
            entry="treatment",
            scope="Scope",
            limits="Limits",
            findings=[dict(index=1, wording="Text", quote="Invented quotation")],
        )
    )
    provider.generate.return_value = LLMResponse(content=raw, model="test", usage={})
    url = f"{URL}/{submission['graph_id']}/versions/1/preparation"
    result = (
        await client.post(url, headers=owner, json={"language": "en", "question": "Sleep?"})
    ).json()
    assert result["issue"] == "unsupported" and result["proposal"] is None
    assert (await db_session.get(PhysicianRun, UUID(result["run_id"]))).original == raw
    provider.generate.side_effect = LLMError("provider unavailable")
    unavailable = await client.post(
        url, headers=owner, json={"language": "en", "question": "Sleep?"}
    )
    assert unavailable.status_code == 503
    assert (await client.get(url, headers=owner)).json() == result


@pytest.mark.asyncio
async def test_editorial_decision_is_distinct_private_and_version_specific(graph_case, db_session):
    client, owner, reviewer, other, submission, owner_id = await _submit_case(
        graph_case, db_session
    )
    sent = await client.post(REVIEWS, headers=owner, json=submission)
    path = REVIEWS + "/" + sent.json()["id"]
    cards = path + "/cards"

    async def write(who, data, status=201):
        response = await client.post(cards, headers=who, json=data)
        assert response.status_code == status, response.text
        return response.json()

    async def inbox(who):
        return (await client.get(REVIEWS, headers=who)).json()[0]

    await write(owner, CARD, 409)
    await client.post(
        path + "/decision", headers=reviewer, json=dict(action="ready", reason="Proceed")
    )
    await write(reviewer, CARD, 404)
    await write(other, CARD, 404)
    for patch in (
        dict(limits="  "),
        dict(clearance_id=str(uuid4())),
        dict(action="publish"),
        dict(approved=True),
    ):
        await write(owner, {**CARD, **patch}, 422)
    draft = (await write(owner, CARD))["cards"][0]
    assert draft["author_id"] == owner_id and draft["submitted_at"] is None
    assert (await inbox(owner))["card_stage"] == "private"
    assert (await inbox(reviewer))["card_stage"] is None
    assert (await client.get(path, headers=reviewer)).json()["cards"] == []
    submit = dict(action="submit", draft_id=draft["id"])
    revise = dict(action="revise", draft_id=draft["id"], reason="Clarify scope")
    await write(reviewer, revise, 409)
    await write(reviewer, submit, 404)
    await write(owner, CARD, 409)
    submitted = await write(owner, submit)
    assert submitted["card_stage"] == "submitted"
    await write(owner, submit, 409)
    await write(owner, revise, 404)
    await write(other, revise, 404)
    await write(reviewer, dict(revise, reason="  "), 422)
    second = dict(CARD, previous=draft["id"], scope="Participants in report 1")
    await write(owner, second, 409)
    result = await write(reviewer, revise)
    assert result["card_stage"] == "revise"
    assert result["decision"]["action"] == "ready"
    await write(reviewer, revise, 409)
    new = (await write(owner, second))["cards"][0]
    assert new["number"] == 2 and new["clearance_id"] == draft["clearance_id"]
    assert (await inbox(reviewer))["card_stage"] == "revise"
    assert len((await client.get(path, headers=reviewer)).json()["cards"]) == 1
    await write(owner, submit, 409)
    await write(owner, dict(submit, draft_id=new["id"]))
    await write(reviewer, dict(revise, action="approve"), 409)
    approved = await write(
        reviewer, dict(action="approve", draft_id=new["id"], reason="Scope explicit")
    )
    assert approved["card_stage"] == "approve"
    latest, old = approved["cards"]
    assert latest["decision"]["actor_id"] == submission["reviewer_id"]
    assert latest["decision"]["draft_id"] == latest["id"] and old["decision"]["action"] == "revise"
    assert old["scope"] == CARD["scope"] and latest["scope"] == second["scope"]
    updated = await write(owner, dict(second, previous=new["id"]))
    assert updated["card_stage"] == "private" and updated["cards"][0]["decision"] is None
    assert (await client.get(path, headers=other)).status_code == 404


@pytest.mark.asyncio
@pytest.mark.parametrize("stage", ["save", "submit", "approve", "history"])
async def test_card_rechecks_omitted_evidence_on_every_transition(graph_case, db_session, stage):
    client, owner, reviewer, _, submission, _ = await _submit_case(graph_case, db_session)
    sent = await client.post(REVIEWS, headers=owner, json=submission)
    path = REVIEWS + "/" + sent.json()["id"]
    await client.post(
        path + "/decision", headers=reviewer, json=dict(action="ready", reason="Proceed")
    )
    cards = path + "/cards"
    actor, command = owner, CARD
    if stage != "save":
        draft = (await client.post(cards, headers=owner, json=CARD)).json()["cards"][0]
        command = dict(action="submit", draft_id=draft["id"])
    if stage in ("approve", "history"):
        assert (await client.post(cards, headers=owner, json=command)).status_code == 201
        actor, command = reviewer, dict(action="approve", draft_id=draft["id"], reason="OK")
    if stage == "history":
        assert (await client.post(cards, headers=actor, json=command)).status_code == 201
    await SourceService(db_session).update(
        UUID(graph_case[2]["pins"][1]["source"]),
        SourceWrite(kind="study", title="Revised", url="https://example.org/revised"),
    )
    detail = (await client.get(path, headers=reviewer)).json()
    assert detail["changed"] is True and detail["card_stage"] is None
    if stage == "history":
        assert detail["cards"][0]["decision"]["action"] == "approve"
    else:
        assert (await client.post(cards, headers=actor, json=command)).status_code == 422
