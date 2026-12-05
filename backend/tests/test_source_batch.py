"""Several sources fetched in one request (entity pages need hundreds)."""
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.service_dependencies import get_source_service
from app.main import app
from app.schemas.source import SourceWrite
from app.services.source_service import SourceService


@pytest.mark.asyncio
async def test_get_many_returns_known_sources_only(db_session):
    service = SourceService(db_session)
    first = await service.create(SourceWrite(kind="study", title="First", url="https://example.com/1"))
    second = await service.create(SourceWrite(kind="study", title="Second", url="https://example.com/2"))

    found = await service.get_many({first.id, second.id, uuid4()})

    assert sorted(s.title for s in found) == ["First", "Second"]
    assert await service.get_many(set()) == []


@pytest.mark.asyncio
async def test_batch_endpoint(db_session):
    service = SourceService(db_session)
    source = await service.create(SourceWrite(kind="study", title="Only", url="https://example.com/only"))
    app.dependency_overrides[get_source_service] = lambda: service
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post("/api/sources/batch", json={"ids": [str(source.id), str(uuid4())]})
            assert response.status_code == 200
            assert [s["title"] for s in response.json()] == ["Only"]
            bad = await client.post("/api/sources/batch", json={"ids": ["not-a-uuid"]})
            assert bad.status_code == 422
    finally:
        app.dependency_overrides.clear()
