"""The public addresses an assistant reads: GET and HEAD, no account, bounded rate."""
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.database import get_db
from app.main import app
from app.utils.rate_limit import limiter
from fixtures.graph import Graph


@pytest_asyncio.fixture
async def graph(db_session):
    graph = Graph(db_session)
    await graph.entity("duloxetine", {"fr": "Duloxétine"})
    await graph.entity("fibromyalgia", {"fr": "Fibromyalgie"})
    graph.source_id = await graph.source("Trial A")
    await graph.relation(graph.source_id, [("agent", "duloxetine"), ("target", "fibromyalgia")])
    return graph


@pytest_asyncio.fixture
async def client(db_session):
    async def override():
        yield db_session

    app.dependency_overrides[get_db] = override
    limiter.reset()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client
    app.dependency_overrides.clear()
    limiter.reset()


@pytest.mark.asyncio
async def test_guide_is_markdown(client):
    answer = await client.get("/api/agent")
    assert answer.status_code == 200
    assert answer.headers["content-type"] == "text/markdown; charset=utf-8"
    assert answer.text.startswith("# AlgiaGraph pour les assistants IA")
    assert (await client.get("/api/agent", params={"lang": "en"})).text.startswith("# AlgiaGraph for AI assistants")


@pytest.mark.asyncio
async def test_dossier_in_markdown_and_json(client, graph):
    question = {"q": "La duloxétine dans la fibromyalgie ?"}
    markdown = await client.get("/api/agent/dossier", params=question)
    assert markdown.headers["content-type"] == "text/markdown; charset=utf-8"
    assert "Duloxétine · effet étudié sur · Fibromyalgie" in markdown.text
    answer = await client.get("/api/agent/dossier", params={**question, "format": "json"})
    assert answer.headers["content-type"] == "application/json"
    assert answer.json()["claims"][0]["supporting_count"] == 1


@pytest.mark.asyncio
async def test_the_given_links_open(client, graph):
    claim = (await client.get("/api/agent/dossier", params={"q": "duloxetine fibromyalgia", "format": "json"})).json()[
        "claims"][0]
    path = "/api/" + claim["api_url"].split("/api/", 1)[1]
    read = await client.get(path)
    assert read.status_code == 200
    study = "/api/" + read.json()["sources"][0]["api_url"].split("/api/", 1)[1]
    assert (await client.get(study)).json()["title"] == "Trial A"


@pytest.mark.asyncio
async def test_head_has_no_body(client, graph):
    for path in ("/api/agent", "/api/agent/dossier?q=duloxetine", f"/api/agent/studies/{graph.source_id}"):
        answer = await client.head(path)
        assert answer.status_code == 200, path
        assert answer.content == b""


@pytest.mark.asyncio
@pytest.mark.parametrize("params", [{}, {"q": "a"}, {"q": "a" * 501}, {"q": "pain", "page": 0}, {"q": "pain", "lang": "de"}])
async def test_invalid_requests_are_refused(client, graph, params):
    assert (await client.get("/api/agent/dossier", params=params)).status_code == 422


@pytest.mark.asyncio
async def test_unknown_records_are_not_found(client, graph):
    for path in (
        f"/api/agent/claims/fibromyalgia/{'0' * 16}", "/api/agent/claims/nothing-here/abc",
        "/api/agent/studies/00000000-0000-0000-0000-000000000000",
    ):
        assert (await client.get(path)).status_code == 404, path


@pytest.mark.asyncio
async def test_rate_is_limited_per_address(client, monkeypatch):
    monkeypatch.setattr(limiter, "enabled", True)
    for _ in range(300):
        assert (await client.get("/api/agent")).status_code == 200
    assert (await client.get("/api/agent")).status_code == 429


@pytest.mark.asyncio
async def test_concepts_preview_reads_no_claim(client, graph, monkeypatch):
    from app.services.inference_service import InferenceService

    async def unexpected(*args, **kwargs):
        raise AssertionError("the preview must stay light")

    monkeypatch.setattr(InferenceService, "infer_for_entity", unexpected)
    answer = await client.get("/api/agent/concepts", params={"q": "duloxétine et fibromialgie"})
    assert answer.status_code == 200
    assert [c["name"] for c in answer.json()["concepts"]] == ["Duloxétine"]
    assert answer.json()["ignored"] == ["fibromialgie"]
    assert [c["name"] for c in answer.json()["nearby"]] == ["Fibromyalgie"]
