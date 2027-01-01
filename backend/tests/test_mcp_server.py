"""The MCP server gives the same texts as the API, and can change nothing."""
from contextlib import asynccontextmanager

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from mcp.client import Client

from app import mcp_server
from app.config import settings
from app.database import get_db
from app.main import app
from app.services.agent.service import AgentService
from app.utils.rate_limit import limiter
from fixtures.graph import Graph

HOST = settings.FRONTEND_URL.split("://", 1)[1].rstrip("/")
HEADERS = {"accept": "application/json, text/event-stream", "host": HOST}
INITIALIZE = {
    "jsonrpc": "2.0", "id": 1, "method": "initialize",
    "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "test", "version": "1"}},
}


@pytest_asyncio.fixture
async def graph(db_session, monkeypatch):
    @asynccontextmanager
    async def session():
        yield db_session

    monkeypatch.setattr(mcp_server, "AsyncSessionLocal", session)
    graph = Graph(db_session)
    await graph.entity("duloxetine", {"fr": "Duloxétine", "en": "Duloxetine"})
    await graph.entity("fibromyalgia", {"fr": "Fibromyalgie", "en": "Fibromyalgia"})
    graph.source_id = await graph.source("Trial A")
    await graph.relation(graph.source_id, [("agent", "duloxetine"), ("target", "fibromyalgia")])
    return graph


@pytest_asyncio.fixture
async def http(db_session):
    async def override():
        yield db_session

    app.dependency_overrides[get_db] = override
    limiter.reset()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client
    app.dependency_overrides.clear()
    limiter.reset()


def text(result) -> str:
    return result.content[0].text


@pytest.mark.asyncio
async def test_lists_three_read_only_tools():
    async with Client(mcp_server.mcp) as client:
        tools = (await client.list_tools()).tools
    assert [t.name for t in tools] == ["dossier", "claim", "study"]
    assert all(t.annotations.read_only_hint and not t.annotations.open_world_hint for t in tools)
    assert all(t.description for t in tools)


@pytest.mark.asyncio
async def test_tool_text_equals_the_api_text(graph, http):
    claim = (await AgentService(graph.db).dossier("duloxetine fibromyalgia", "fr")).claims[0]
    async with Client(mcp_server.mcp) as client:
        for tool, arguments, path in (
            ("dossier", {"question": "duloxetine fibromyalgia"}, "dossier?q=duloxetine%20fibromyalgia"),
            ("claim", {"entity": "fibromyalgia", "claim_id": claim.claim_id}, f"claims/fibromyalgia/{claim.claim_id}"),
            ("study", {"source_id": str(graph.source_id)}, f"studies/{graph.source_id}"),
        ):
            result = await client.call_tool(tool, arguments)
            assert not result.is_error
            assert text(result) == (await http.get(f"/api/agent/{path}")).text, tool


@pytest.mark.asyncio
async def test_unknown_claim_is_a_tool_error(graph):
    async with Client(mcp_server.mcp) as client:
        result = await client.call_tool("claim", {"entity": "fibromyalgia", "claim_id": "0" * 16})
    assert result.is_error
    assert "Claim not found" in text(result)


@pytest.mark.asyncio
async def test_a_failure_is_not_presented_as_missing_data(graph, monkeypatch):
    async def broken(*args, **kwargs):
        raise RuntimeError("password=secret")

    monkeypatch.setattr(AgentService, "dossier", broken)
    async with Client(mcp_server.mcp) as client:
        result = await client.call_tool("dossier", {"question": "duloxetine"})
    assert result.is_error
    assert "does not mean that data is missing" in text(result)
    assert "secret" not in text(result)


@pytest.mark.asyncio
async def test_http_address(graph, http, monkeypatch):
    """One lifespan for every HTTP check: the session manager runs once per process."""
    async with mcp_server.mcp.session_manager.run():
        answer = await http.post("/api/mcp", json=INITIALIZE, headers=HEADERS)
        assert answer.status_code == 200  # no redirection to /api/mcp/
        assert answer.json()["result"]["serverInfo"]["name"] == "AlgiaGraph"

        call = {"jsonrpc": "2.0", "id": 2, "method": "tools/call",
                "params": {"name": "dossier", "arguments": {"question": "duloxetine"}}}
        answer = await http.post("/api/mcp", json=call, headers={**HEADERS, "mcp-protocol-version": "2025-06-18"})
        assert "# Dossier AlgiaGraph" in answer.json()["result"]["content"][0]["text"]

        foreign = await http.post("/api/mcp", json=INITIALIZE, headers={**HEADERS, "host": "evil.test"})
        assert foreign.status_code == 421

        monkeypatch.setattr(limiter, "enabled", True)
        limiter.reset()
        statuses = [(await http.post("/api/mcp", json=INITIALIZE, headers=HEADERS)).status_code for _ in range(301)]
        assert statuses[:300] == [200] * 300 and statuses[300] == 429
