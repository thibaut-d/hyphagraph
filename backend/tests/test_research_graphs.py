"""Exercise authenticated graph storage on the test database, including real inference."""

from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from uuid import UUID, uuid4

import pytest
import pytest_asyncio
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.research_graphs import router
from app.database import get_db
from app.models.source_revision import SourceRevision
from app.models.user import User
from app.schemas.entity import EntityWrite
from app.schemas.relation import RelationWrite, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services import publication_passages
from app.services.entity_service import EntityService
from app.services.inference_service import InferenceService
from app.services.relation_service import RelationService
from app.services.source_service import SourceService
from app.utils.auth import create_access_token, decode_access_token_payload

URL = "/api/research-graphs"


@pytest_asyncio.fixture
async def graph_case(db_session):
    app = FastAPI()
    app.include_router(router, prefix="/api")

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


def test_correction_origin_migration_preserves_existing_draft():
    versions = Path(__file__).parents[1] / "alembic" / "versions"
    with sa.create_engine("sqlite://").begin() as connection:
        connection.execute(sa.text("create table users (id char(32) primary key)"))
        for name in ("050_finding_requests", "053_finding_drafts", "054_correction_origin"):
            spec = spec_from_file_location(name, versions / (name + ".py"))
            migration = module_from_spec(spec)
            spec.loader.exec_module(migration)
            migration.op = Operations(MigrationContext.configure(connection))
            migration.upgrade()
            if name == "053_finding_drafts":
                connection.execute(
                    sa.text(
                        "insert into finding_drafts (id, created_at, author_id, draft_id, number, is_current, revision_id, evidence, reason) "
                        "values ('a', CURRENT_TIMESTAMP, 'b', 'c', 1, 1, 'd', '{}', 'check timing')"
                    )
                )
        assert (
            connection.scalar(
                sa.text("select count(*) from finding_drafts where based_on_request_id is null")
            )
            == 1
        )
        assert {
            index["name"] for index in sa.inspect(connection).get_indexes("finding_drafts")
        } == {"ix_finding_draft_submission", "uq_current_finding_draft"}
        migration.downgrade()
        assert connection.scalar(sa.text("select reason from finding_drafts")) == "check timing"
        assert "based_on_request_id" not in {
            col["name"] for col in sa.inspect(connection).get_columns("finding_drafts")
        }


def test_selection_reading_migration_preserves_cards():
    path = Path(__file__).parents[1] / "alembic" / "versions" / "055_selection_readings.py"
    spec = spec_from_file_location(path.stem, path)
    migration = module_from_spec(spec)
    spec.loader.exec_module(migration)
    with sa.create_engine("sqlite://").begin() as connection:
        connection.execute(sa.text("create table practitioner_drafts (id char(32) primary key)"))
        connection.execute(sa.text("insert into practitioner_drafts values ('original')"))
        migration.op = Operations(MigrationContext.configure(connection))
        migration.upgrade()
        assert len(sa.inspect(connection).get_foreign_keys("selection_readings")) == 2
        spec = spec_from_file_location(
            "056_reading_support", path.with_name("056_reading_support.py")
        )
        support = module_from_spec(spec)
        spec.loader.exec_module(support)
        support.op = migration.op
        support.upgrade()
        assert "support" in {
            c["name"] for c in sa.inspect(connection).get_columns("selection_readings")
        }
        support.downgrade()
        assert (
            connection.scalar(sa.text("select id from practitioner_drafts where citations is null"))
            == "original"
        )
        migration.downgrade()
        assert connection.scalar(sa.text("select id from practitioner_drafts")) == "original"
        assert not sa.inspect(connection).has_table("selection_readings")


def test_field_edit_migration_round_trip():
    path = Path(__file__).parents[1] / "alembic" / "versions" / "059_graph_fields.py"
    spec = spec_from_file_location(path.stem, path)
    migration = module_from_spec(spec)
    spec.loader.exec_module(migration)
    with sa.create_engine("sqlite://").begin() as connection:
        connection.execute(
            sa.text("create table research_graph_revisions (id char(32) primary key)")
        )
        connection.execute(sa.text("insert into research_graph_revisions values ('prior')"))
        migration.op = Operations(MigrationContext.configure(connection))
        migration.upgrade()
        assert (
            connection.scalar(
                sa.text("select id from research_graph_revisions where field_edits is null")
            )
            == "prior"
        )
        migration.downgrade()
        assert connection.scalar(sa.text("select id from research_graph_revisions")) == "prior"


@pytest.mark.asyncio
@pytest.mark.parametrize("case", ["private", "retain", "revise", "drift", "late", "return"])
async def test_field_edit_is_private_scoped_and_explicit(graph_case, db_session, case):
    from app.models.relation_revision import RelationRevision

    client, owner, peer, other, data, actor = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    pin = body["pins"][0]
    row = await db_session.get(RelationRevision, UUID(pin["revision"]))
    row.scope = {**row.scope, "timeframe": "After treatment"}
    await db_session.commit()
    sent = (await client.post(REVIEWS, headers=owner, json=data)).json()
    path = REVIEWS + "/" + sent["id"]
    shared = case != "private"
    await client.post(path + "/decision", headers=peer, json={"action": "ready", "reason": "Test"})
    card = (await client.post(path + "/cards", headers=owner, json=CARD)).json()["cards"][0]
    if shared:
        await client.post(
            path + "/cards", headers=owner, json={"action": "submit", "draft_id": card["id"]}
        )
    await SourceService(db_session).update(
        UUID(pin["source"]),
        SourceWrite(kind="study", title="Revised", url="https://example.org/new"),
    )
    route = path + "/comparisons/" + pin["source"]
    result = (await client.get(route, headers=peer)).json()
    opinion = dict(
        token=result["token"],
        graph="revise",
        card="retain" if shared else None,
        reason="Check dates",
    )
    response = (await client.post(route, headers=peer, json=opinion)).json()
    edit = dict(
        expected_version=1,
        editions={pin["source"]: result["boundary"]["current"]},
        relation=pin["relation"],
        opinion_token=response["opinion"]["token"],
        field="timeframe",
        value="After first visit",
        reason="Different baseline",
        support={"label": "Table 1"},
    )
    write = path + "/field-corrections"
    for viewer in (peer, other):
        assert (await client.post(write, headers=viewer, json=edit)).status_code == 404
    assert (
        await client.post(
            write, headers=owner, json=dict(edit, relation=body["pins"][1]["relation"])
        )
    ).status_code == 404
    assert (
        await client.post(write, headers=owner, json=dict(edit, opinion_token="a" * 64))
    ).status_code == 409
    assert (
        await client.post(write, headers=owner, json=dict(edit, value="After treatment"))
    ).status_code == 422
    assert (
        await client.post(
            write, headers=owner, json=dict(edit, support={"label": "X", "block": "t0001"})
        )
    ).status_code == 422
    saved = await client.post(write, headers=owner, json=edit)
    assert saved.status_code == 201, saved.text
    graph = saved.json()
    change = graph["field_edits"][0]
    assert graph["number"] == 2 and graph["based_on"] == 1 and graph["pins"] == [pin]
    assert change["author_id"] == actor and change["review_id"] == sent["id"]
    assert change["original"] == "After treatment" and change["value"] == edit["value"]
    assert change["evidence"]["source_revision"] == result["boundary"]["current"]
    assert change["previous_source"] == result["boundary"]["previous"]
    assert (await client.post(write, headers=owner, json=edit)).status_code == 409
    assert (await client.get(path, headers=peer)).json()["version"]["field_edits"] == []
    assert len((await client.get(REVIEWS, headers=peer)).json()) == 1
    submit = dict(data, number=2)
    outsider = decode_access_token_payload(other["Authorization"].split()[1])["sub"]
    assert (
        await client.post(REVIEWS, headers=owner, json=dict(submit, reviewer_id=outsider))
    ).status_code == 409
    if case == "drift":
        await SourceService(db_session).update(
            UUID(pin["source"]),
            SourceWrite(kind="study", title="Third", url="https://example.org/third"),
        )
        assert (await client.post(REVIEWS, headers=owner, json=submit)).status_code == 422
        return
    submitted = await client.post(REVIEWS, headers=owner, json=submit)
    assert submitted.status_code == 201, submitted.text
    fresh = REVIEWS + "/" + submitted.json()["id"]
    reviewed = (await client.get(fresh, headers=peer)).json()
    assert reviewed["version"]["field_edits"] == [change] and not reviewed["changed"]
    assert not reviewed["cards"] and not reviewed["decision"]
    decision = dict(action="ready", reason="Technical check")
    assert (await client.post(fresh + "/decision", headers=peer, json=decision)).status_code == 422
    context = reviewed["field_review"]
    assert [c["id"] for c in context["prior_cards"]] == ([card["id"]] if shared else [])
    endpoint = fresh + "/decision"
    decision.update(accept_fields=[pin["relation"]])
    assert (await client.post(endpoint, headers=peer, json=decision)).status_code == 422
    assessment = dict(
        draft=card["id"], verdict="revise" if case == "revise" else "retain", reason="Check limits"
    )
    check = dict(
        token=context["token"],
        checked_relations=[pin["relation"]],
        assessments=[assessment] if shared else [],
    )
    invalid = [
        dict(check, checked_relations=[str(uuid4())]),
        dict(check, assessments=[] if shared else [assessment]),
        dict(check, assessments=[dict(assessment, draft=str(uuid4()))]),
        dict(check, assessments=[assessment, assessment]),
    ]
    for wrong in invalid:
        assert (
            await client.post(endpoint, headers=peer, json=dict(decision, field_check=wrong))
        ).status_code == 422
    decision.update(field_check=check)
    for viewer in (owner, other):
        assert (await client.post(endpoint, headers=viewer, json=decision)).status_code == 404
    assert (
        await client.post(
            endpoint, headers=peer, json=dict(decision, field_check=dict(check, token="b" * 64))
        )
    ).status_code == 422
    if case == "late":
        await SourceService(db_session).update(
            UUID(pin["source"]),
            SourceWrite(kind="study", title="Third", url="https://example.org/third"),
        )
        assert (await client.post(endpoint, headers=peer, json=decision)).status_code == 422
        return
    if case == "return":
        send_back = dict(action="revise", reason="Recheck")
        assert (
            await client.post(endpoint, headers=peer, json=dict(send_back, field_check=check))
        ).status_code == 422
        assert (await client.post(endpoint, headers=peer, json=send_back)).status_code == 201
        return
    response = await client.post(endpoint, headers=peer, json=decision)
    assert response.status_code == 201, response.text
    for viewer in (peer, owner):
        saved_check = (await client.get(fresh, headers=viewer)).json()
        assert saved_check["field_review"]["recorded"] == check
        assert saved_check["decision"]["actor_id"] == data["reviewer_id"]
        assert not saved_check["cards"] and saved_check["action"] == "ready"
    prior = (await client.get(path, headers=owner)).json()["cards"][0]
    assert prior["id"] == card["id"] and prior["limits"] == card["limits"] and not prior["decision"]
    assert (await client.post(endpoint, headers=peer, json=decision)).status_code == 409
    await db_session.refresh(row)
    assert row.scope["timeframe"] == "After treatment"
    copied = await client.post(
        URL + "/" + data["graph_id"] + "/versions",
        headers=owner,
        json=dict(expected_version=2, based_on=2, pins=body["pins"]),
    )
    assert copied.json()["field_edits"] == [change]


def test_field_check_migration_round_trip():
    path = Path(__file__).parents[1] / "alembic" / "versions" / "060_field_checks.py"
    spec = spec_from_file_location(path.stem, path)
    migration = module_from_spec(spec)
    spec.loader.exec_module(migration)
    with sa.create_engine("sqlite://").begin() as connection:
        connection.execute(sa.text("create table research_decisions (id char(32) primary key)"))
        connection.execute(sa.text("insert into research_decisions values ('prior')"))
        migration.op = Operations(MigrationContext.configure(connection))
        migration.upgrade()
        assert (
            connection.scalar(
                sa.text("select id from research_decisions where field_check is null")
            )
            == "prior"
        )
        migration.downgrade()
        assert connection.scalar(sa.text("select id from research_decisions")) == "prior"


def test_comparison_migration_round_trip():
    path = Path(__file__).parents[1] / "alembic" / "versions" / "058_evidence_opinions.py"
    spec = spec_from_file_location(path.stem, path)
    migration = module_from_spec(spec)
    spec.loader.exec_module(migration)
    with sa.create_engine("sqlite://").begin() as connection:
        migration.op = Operations(MigrationContext.configure(connection))
        migration.upgrade()
        assert sa.inspect(connection).has_table("evidence_opinions")
        migration.downgrade()
        assert not sa.inspect(connection).has_table("evidence_opinions")


def test_comparison_bounds_and_unknown_text():
    from app.services.evidence_comparison import compare_imports

    left, right = compare_imports("body 40 end", "body 45 end")
    assert (left.excerpt, right.excerpt) == ("0", "5")
    left, right = compare_imports(None, "x" * 5000)
    assert left.length is None and right.changed_length == 5000 and len(right.excerpt) == 800
    left, right = compare_imports("same", "same")
    assert left.changed_length == right.changed_length == 0


@pytest.mark.asyncio
@pytest.mark.parametrize("shared", [True, False])
async def test_comparison_opinion_is_advisory_scoped_and_versioned(graph_case, db_session, shared):
    client, owner, peer, other, data, _ = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    pin = body["pins"][0]
    sid = UUID(pin["source"])
    old = await db_session.scalar(
        sa.select(SourceRevision).where(SourceRevision.source_id == sid, SourceRevision.is_current)
    )
    old.document_text = "Abstract"
    await db_session.commit()
    sent = (await client.post(REVIEWS, headers=owner, json=data)).json()
    path = REVIEWS + "/" + sent["id"]
    await client.post(path + "/decision", headers=peer, json={"action": "ready", "reason": "Test"})
    card = (await client.post(path + "/cards", headers=owner, json=CARD)).json()["cards"][0]
    if shared:
        await client.post(
            path + "/cards", headers=owner, json={"action": "submit", "draft_id": card["id"]}
        )
    route = path + "/comparisons/" + str(sid)
    assert (await client.get(route, headers=peer)).status_code == 404
    await SourceService(db_session).update(
        sid, SourceWrite(kind="study", title="Revised", url="https://example.org/new")
    )
    new = await db_session.scalar(
        sa.select(SourceRevision).where(SourceRevision.source_id == sid, SourceRevision.is_current)
    )
    new.document_text = "Abstract\nImproved sleep"
    await db_session.commit()
    assert (await client.get(route, headers=other)).status_code == 404
    assert (
        await client.get(path + "/comparisons/" + str(uuid4()), headers=peer)
    ).status_code == 404
    result = (await client.get(route, headers=peer)).json()
    assert result["boundary"]["draft"] == (card["id"] if shared else None)
    assert result["after"]["excerpt"] == "\nImproved sleep"
    finding = result["findings"][0]
    assert finding["matched_before"] is False and finding["matched_after"] is True
    assert finding["before"] == finding["after"] and finding["selected"]
    note = dict(
        token=result["token"],
        graph="retain",
        card="revise" if shared else None,
        reason="Inspect timing",
    )
    assert (await client.post(route, headers=owner, json=note)).status_code == 404
    assert (
        await client.post(route, headers=peer, json=dict(note, card=None if shared else "retain"))
    ).status_code == 409
    assert (await client.post(route, headers=peer, json=dict(note, reason="  "))).status_code == 422
    saved = await client.post(route, headers=peer, json=note)
    assert saved.status_code == 201, saved.text
    assert (await client.post(route, headers=peer, json=note)).status_code == 409
    report = (await client.get(path, headers=owner)).json()
    assert report["changed"] and report["cards"][0]["decision"] is None
    assert report["opinions"][0]["boundary"] == result["boundary"]
    assert report["opinions"][0]["actor_id"] == data["reviewer_id"]
    assert (await client.get(route, headers=owner)).json()["opinion"]["reason"] == "Inspect timing"
    note["token"] = saved.json()["token"]
    await SourceService(db_session).update(
        sid, SourceWrite(kind="study", title="Another", url="https://example.org/another")
    )
    assert (await client.post(route, headers=peer, json=note)).status_code == 409
    assert (await client.get(route, headers=peer)).json()["opinion"] is None


def test_source_baseline_migration_preserves_legacy_selections():
    path = Path(__file__).parents[1] / "alembic" / "versions" / "057_selection_sources.py"
    spec = spec_from_file_location(path.stem, path)
    migration = module_from_spec(spec)
    spec.loader.exec_module(migration)
    with sa.create_engine("sqlite://").begin() as connection:
        connection.execute(
            sa.text("create table research_graph_revisions (id char(32) primary key)")
        )
        connection.execute(sa.text("insert into research_graph_revisions values ('saved')"))
        migration.op = Operations(MigrationContext.configure(connection))
        migration.upgrade()
        assert (
            connection.scalar(
                sa.text("select id from research_graph_revisions where source_versions is null")
            )
            == "saved"
        )
        migration.downgrade()
        assert connection.scalar(sa.text("select id from research_graph_revisions")) == "saved"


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
@pytest.mark.parametrize("switch", [False, True])
async def test_follow_up_is_private_until_revised_and_sent(graph_case, db_session, switch):
    client, author, reviewer, other, review, _ = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    inbox = URL + "/requests"
    target = dict(entity_id=body["entity_id"], pin=body["pins"][1])
    activity = inbox + "/activity/" + target["pin"]["revision"]
    assert (await client.get(activity)).status_code == 401
    preview = (await client.post(inbox + "/preview", headers=author, json=target)).json()
    data = dict(
        **target,
        fingerprint=preview["fingerprint"],
        reason="Check timing",
        proposal="First wording",
    )
    to = {"reviewer_id": review["reviewer_id"]}
    sent = (await client.post(inbox, headers=author, json={**data, **to})).json()
    path = inbox + "/" + sent["id"]
    result = await client.get(activity, headers=author)
    assert "no-store" in result.headers["cache-control"]
    assert result.json()["request_id"] == sent["id"] and not result.json()["answered"]
    assert (await client.post(path + "/revise", headers=author)).status_code == 404
    feedback = "Look at the last visit"
    assert (
        await client.post(path + "/reply", headers=reviewer, json={"response": feedback})
    ).status_code == 200
    assert (await client.get(activity, headers=author)).json()["answered"]
    for actor in (reviewer, other):
        assert (await client.post(path + "/revise", headers=actor)).status_code == 404
        assert not (await client.get(activity, headers=actor)).json()["request_id"]
    initial = await client.post(path + "/revise", headers=author)
    assert initial.status_code == 201
    draft = initial.json()
    assert draft["based_on_request_id"] == sent["id"] and draft["proposal"] == data["proposal"]
    assert draft["evidence"] == sent["evidence"] and "reviewer_id" not in draft
    assert feedback not in initial.text
    assert (await client.post(path + "/revise", headers=author)).status_code == 409
    assert (await client.get(activity, headers=author)).json()["draft_version"] == draft["id"]
    assert not (await client.get(activity, headers=reviewer)).json()["draft_version"]
    drafts = inbox + "/drafts"
    assert (
        await client.post(drafts + "/" + draft["id"] + "/send", headers=author, json=to)
    ).status_code == 422
    data.update(previous_id=draft["id"], proposal="Updated wording")
    next_version = (await client.post(drafts, headers=author, json=data)).json()
    assert next_version["based_on_request_id"] == sent["id"]
    if switch:
        to = {"reviewer_id": decode_access_token_payload(other["Authorization"].split()[1])["sub"]}
    revised = await client.post(
        drafts + "/" + next_version["id"] + "/send", headers=author, json=to
    )
    assert revised.status_code == 201 and revised.json()["proposal"] == "Updated wording"
    assert (await client.post(path + "/revise", headers=author)).status_code == 409
    own = (await client.get(inbox, headers=author)).json()
    assert own[0]["previous_request_id"] == sent["id"] and own[1]["response"] == feedback
    assert own[1]["proposal"] == "First wording"
    received = await client.get(inbox, headers=other if switch else reviewer)
    assert next_version["id"] not in received.text
    if switch:
        assert len(received.json()) == 1 and sent["id"] not in received.text
        assert feedback not in received.text and "First wording" not in received.text
        assert "Updated wording" not in (await client.get(inbox, headers=reviewer)).text
    else:
        assert received.json()[0]["previous_request_id"] == sent["id"]


@pytest.mark.asyncio
async def test_answered_request_cannot_be_revised_against_another_edition(graph_case, db_session):
    client, author, reviewer, _, review, _ = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    inbox = URL + "/requests"
    target = dict(entity_id=body["entity_id"], pin=body["pins"][1])
    preview = (await client.post(inbox + "/preview", headers=author, json=target)).json()
    data = dict(
        **target,
        fingerprint=preview["fingerprint"],
        reason="Check timing",
        reviewer_id=review["reviewer_id"],
    )
    sent = (await client.post(inbox, headers=author, json=data)).json()
    path = inbox + "/" + sent["id"]
    await client.post(path + "/reply", headers=reviewer, json={"response": "Check date"})
    original = sent["evidence"]
    source = await db_session.get(SourceRevision, UUID(original["source_revision"]))
    source.title = "Another edition"
    await db_session.commit()
    assert (await client.post(path + "/revise", headers=author)).status_code == 422
    assert (await client.get(inbox + "/drafts", headers=author)).json() == []
    assert (await client.get(inbox, headers=author)).json()[0]["evidence"] == original


@pytest.mark.asyncio
@pytest.mark.parametrize("switch", [False, True])
async def test_reading_from_answer_to_cited_card(graph_case, db_session, switch):
    client, author, reviewer, other, submission, _ = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    inbox = URL + "/requests"
    pin = body["pins"][1]
    target = dict(entity_id=body["entity_id"], pin=pin)
    preview = (await client.post(inbox + "/preview", headers=author, json=target)).json()
    data = dict(
        **target,
        fingerprint=preview["fingerprint"],
        reason="Private question",
        proposal="At final visit",
        reviewer_id=submission["reviewer_id"],
    )
    sent = (await client.post(inbox, headers=author, json=data)).json()
    path = inbox + "/" + sent["id"]
    attach = path + "/select"
    new = {"name": "Sleep"}
    assert (await client.post(attach, headers=author, json=new)).status_code == 404
    await client.post(path + "/reply", headers=reviewer, json={"response": "Private answer"})
    assert (await client.post(attach, headers=other, json=new)).status_code == 404
    assert (await client.post(attach, headers=reviewer, json=new)).status_code == 404
    assert (
        await client.post(attach, headers=author, json={**new, "wording": "Forged"})
    ).status_code == 422
    created = await client.post(attach, headers=author, json=new)
    assert created.status_code == 201, created.text
    assert created.json()["pins"] == [pin]
    assert created.json()["readings"][0]["request_id"] == sent["id"]
    for block in ("t0001", "//invalid", "https://example.org"):
        invalid = dict(new, support={"label": "Table 1", "block": block})
        assert (await client.post(attach, headers=author, json=invalid)).status_code == 422
    same = dict(
        graph_id=submission["graph_id"],
        expected_version=1,
        support={"label": "Table 1 and supplementary figure 1B"},
    )
    linked = await client.post(attach, headers=author, json=same)
    assert linked.status_code == 201, linked.text
    assert linked.json()["number"] == 2 and linked.json()["pins"] == body["pins"]
    assert (await client.post(attach, headers=author, json=same)).status_code == 409
    versions = f"{URL}/{submission['graph_id']}/versions"
    assert (await client.get(versions + "/1", headers=author)).json()["readings"] == []
    append = dict(expected_version=2, based_on=2, pins=body["pins"])
    saved = (await client.post(versions, headers=author, json=append)).json()
    assert saved["readings"] == linked.json()["readings"]
    who = other if switch else reviewer
    uid = decode_access_token_payload(who["Authorization"].split()[1])["sub"]
    shared = await client.post(
        REVIEWS, headers=author, json=dict(submission, number=3, reviewer_id=uid)
    )
    assert shared.status_code == 201, shared.text
    review = REVIEWS + "/" + shared.json()["id"]
    view = await client.get(review, headers=who)
    assert "Private answer" not in view.text and "Private question" not in view.text
    assert (sent["id"] in view.text) == (not switch)
    assert view.json()["version"]["readings"][0]["evidence"] == sent["evidence"]
    assert view.json()["version"]["readings"][0]["support"]["label"] == same["support"]["label"]
    ready = dict(action="ready", reason="Permitted for drafting only")
    for ids in ([], [str(uuid4())], [pin["relation"]] * 2):
        assert (
            await client.post(
                review + "/decision", headers=who, json=dict(ready, accept_readings=ids)
            )
        ).status_code == 422
    result = await client.post(
        review + "/decision", headers=who, json=dict(ready, accept_readings=[pin["relation"]])
    )
    assert result.status_code == 201, result.text
    cards = review + "/cards"
    cite = dict(relation=pin["relation"], field="limits")
    for invalid in (
        [cite, cite],
        [dict(cite, relation=body["pins"][0]["relation"])],
        [dict(cite, field="other")],
    ):
        assert (
            await client.post(cards, headers=author, json=dict(CARD, citations=invalid))
        ).status_code == 422
    first = (await client.post(cards, headers=author, json=dict(CARD, citations=[cite]))).json()[
        "cards"
    ][0]
    assert first["citations"] == [cite]
    assert (await client.get(review, headers=who)).json()["cards"] == []
    history = (
        await client.post(cards, headers=author, json=dict(CARD, previous=first["id"]))
    ).json()["cards"]
    assert [c["citations"] for c in history] == [[], [cite]]
    removed = await client.post(
        versions,
        headers=author,
        json=dict(append, expected_version=3, based_on=3, drop_readings=[pin["relation"]]),
    )
    assert removed.json()["readings"] == []
    source = await db_session.get(SourceRevision, UUID(sent["evidence"]["source_revision"]))
    source.title = "New edition"
    await db_session.commit()
    assert (await client.post(attach, headers=author, json=new)).status_code == 422
    stale = (await client.get(review, headers=author)).json()
    assert stale["changed"] and stale["cards"][1]["citations"] == [cite]
    assert (
        await client.post(
            cards, headers=author, json=dict(action="submit", draft_id=history[0]["id"])
        )
    ).status_code == 422


@pytest.mark.asyncio
@pytest.mark.parametrize("index", [0, 1])
async def test_impact_reassessment_is_private_versioned_and_scoped(graph_case, db_session, index):
    client, owner, peer, other, data, _ = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    sent = (await client.post(REVIEWS, headers=owner, json=data)).json()
    path = REVIEWS + "/" + sent["id"]
    await client.post(path + "/decision", headers=peer, json={"action": "ready", "reason": "Test"})
    card = (await client.post(path + "/cards", headers=owner, json=CARD)).json()["cards"][0]
    pin = body["pins"][index]
    private = (
        await client.post(
            URL, headers=owner, json={**body, "name": "Other selection", "pins": [pin]}
        )
    ).json()
    assert (await client.get(REVIEWS, headers=peer)).json()[0]["version"]["changes"] == []
    await SourceService(db_session).update(
        UUID(pin["source"]),
        SourceWrite(kind="study", title="Revised", url="https://example.org/revised"),
    )
    library = (await client.get(URL, headers=owner)).json()
    assert len(library) == 2 and all(len(g["changes"]) == 1 for g in library)
    assert (await client.get(URL, headers=peer)).json() == []
    assert (await client.get(REVIEWS, headers=other)).json() == []
    own = (await client.get(REVIEWS, headers=owner)).json()[0]
    review = (await client.get(REVIEWS, headers=peer)).json()[0]
    assert own["has_card"] and not review["has_card"]
    assert own["card_stage"] is None and review["card_stage"] is None
    assert own["version"]["can_reassess"] and not review["version"]["can_reassess"]
    change = own["version"]["changes"][0]
    assert change["previous"] != change["current"] and change["source_id"] == pin["source"]
    assert "bibliography" in change["fields"]
    assert change["selected" if index == 0 else "omitted"] == [pin["relation"]]
    assert not change["finding_changed"]
    assert (
        await client.post(REVIEWS, headers=owner, json=dict(data, graph_id=private["graph_id"]))
    ).status_code == 422
    route = URL + "/" + data["graph_id"] + "/reassess"
    action = {"expected_version": 1, "editions": {pin["source"]: change["current"]}}
    assert (await client.post(route, headers=peer, json=action)).status_code == 404
    assert (
        await client.post(
            route, headers=owner, json=dict(action, editions={pin["source"]: change["previous"]})
        )
    ).status_code == 422
    response = await client.post(route, headers=owner, json=action)
    assert response.status_code == 201, response.text
    successor = response.json()
    assert successor["based_on"] == 1 and successor["number"] == 2
    assert not successor["changes"] and successor["pins"] == sent["version"]["pins"]
    assert (await client.post(route, headers=owner, json=action)).status_code == 409
    historical = (await client.get(path, headers=owner)).json()
    assert historical["changed"] and not historical["version"]["can_reassess"]
    assert historical["cards"] == [card]
    assert len((await client.get(REVIEWS, headers=peer)).json()) == 1
    fresh = (await client.post(REVIEWS, headers=owner, json=dict(data, number=2))).json()
    assert not fresh["changed"] and not fresh["cards"] and fresh["decision"] is None


@pytest.mark.asyncio
async def test_document_only_update_keeps_old_citation_out_of_successor(graph_case, db_session):
    client, author, peer, _, submission, _ = await _submit_case(graph_case, db_session)
    _, _, body = graph_case
    pin = body["pins"][1]
    inbox = URL + "/requests"
    target = {"entity_id": body["entity_id"], "pin": pin}
    preview = (await client.post(inbox + "/preview", headers=author, json=target)).json()
    sent = (
        await client.post(
            inbox,
            headers=author,
            json=dict(
                target,
                reason="Timing",
                proposal="Final visit",
                reviewer_id=submission["reviewer_id"],
                fingerprint=preview["fingerprint"],
            ),
        )
    ).json()
    request = inbox + "/" + sent["id"]
    await client.post(request + "/reply", headers=peer, json={"response": "Check the source"})
    graph = (
        await client.post(request + "/select", headers=author, json={"name": "Follow-up"})
    ).json()
    review = (
        await client.post(
            REVIEWS, headers=author, json=dict(submission, graph_id=graph["graph_id"])
        )
    ).json()
    path = REVIEWS + "/" + review["id"]
    await client.post(
        path + "/decision",
        headers=peer,
        json=dict(action="ready", reason="Drafting only", accept_readings=[pin["relation"]]),
    )
    citation = {"field": "limits", "relation": pin["relation"]}
    saved = (
        await client.post(path + "/cards", headers=author, json=dict(CARD, citations=[citation]))
    ).json()["cards"][0]
    await client.post(
        path + "/cards", headers=author, json=dict(action="submit", draft_id=saved["id"])
    )
    old = await db_session.get(SourceRevision, UUID(sent["evidence"]["source_revision"]))
    old.is_current = False
    await db_session.flush()
    current = SourceRevision(
        source_id=old.source_id,
        title=old.title,
        url=old.url,
        kind=old.kind,
        year=old.year,
        authors=old.authors,
        summary=old.summary,
        trust_level=old.trust_level,
        calculated_trust_level=old.calculated_trust_level,
        document_text="Expanded full text",
        status="confirmed",
        is_current=True,
    )
    db_session.add(current)
    await db_session.commit()
    for actor in (author, peer):
        item = (await client.get(REVIEWS, headers=actor)).json()[0]
        assert item["has_card"] and item["card_stage"] is None
        change = item["version"]["changes"][0]
        assert change["fields"] == ["document"] and not change["finding_changed"]
        assert change["previous"] == str(old.id) and change["current"] == str(current.id)
    assert (
        await client.post(
            path + "/cards",
            headers=peer,
            json=dict(action="approve", reason="Check", draft_id=saved["id"]),
        )
    ).status_code == 422
    renewed = await client.post(
        URL + "/" + graph["graph_id"] + "/reassess",
        headers=author,
        json=dict(expected_version=1, editions={pin["source"]: str(current.id)}),
    )
    assert renewed.status_code == 201, renewed.text
    assert not renewed.json()["readings"] and not renewed.json()["changes"]
    previous = (await client.get(path, headers=peer)).json()
    assert previous["version"]["readings"][0]["request_id"] == sent["id"]
    assert previous["cards"][0]["citations"] == [citation] and previous["changed"]


@pytest.mark.asyncio
async def test_missing_edition_requires_reselection(graph_case, db_session):
    client, (author, _), body = graph_case
    saved = (await client.post(URL, headers=author, json=body)).json()
    source = body["pins"][0]["source"]
    await db_session.execute(
        sa.update(SourceRevision)
        .where(SourceRevision.source_id == UUID(source))
        .values(is_current=False)
    )
    await db_session.commit()
    change = (await client.get(URL, headers=author)).json()[0]["changes"][0]
    assert change["current"] is None and change["reselect"]
    assert (
        await client.post(
            URL + "/" + saved["graph_id"] + "/reassess",
            headers=author,
            json={"expected_version": 1, "editions": {source: None}},
        )
    ).status_code == 422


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
