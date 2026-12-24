"""Exercise authenticated graph storage on the test database, including real inference."""

from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from uuid import uuid4

import pytest
import pytest_asyncio
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.research_graphs import router
from app.database import get_db
from app.models.user import User
from app.schemas.entity import EntityWrite
from app.schemas.relation import RelationWrite, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services.entity_service import EntityService
from app.services.inference_service import InferenceService
from app.services.relation_service import RelationService
from app.services.source_service import SourceService
from app.utils.auth import create_access_token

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
            SourceWrite(kind="study", title=f"Report {i}", url=f"https://example.org/{i}")
        )
        await RelationService(db_session).create(
            RelationWrite(
                source_id=source.id,
                kind="treats",
                direction="supports",
                confidence=0.8,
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
