"""Readings are served from a cache while the graph is unchanged (response_cache.py)."""
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.api import inferences
from app.api.inference_dependencies import get_inference_service
from app.api.service_dependencies import get_entity_service
from app.main import app
from app.schemas.inference import InferenceRead
from app.services.inference.response_cache import ReadingCache


def test_cache_follows_the_stamp_and_its_byte_bound():
    cache = ReadingCache(max_bytes=10)
    cache.put(("a",), 1, b"12345")
    assert cache.get(("a",), 1) == b"12345"
    assert cache.get(("a",), 2) is None  # the graph changed
    assert cache.get(("a",), 1) is None  # and the stale item is gone
    cache.put(("a",), None, b"x")
    assert cache.get(("a",), None) is None  # no stamp, no cache
    cache.put(("a",), 1, b"12345")
    cache.put(("b",), 1, b"123456")  # 11 bytes > 10: the oldest goes
    assert cache.get(("a",), 1) is None and cache.get(("b",), 1) == b"123456"


@pytest.mark.asyncio
async def test_reading_is_computed_once_per_graph_state(monkeypatch):
    entity_id = uuid4()
    entity_service = AsyncMock()
    entity_service.resolve_ref_to_id.return_value = entity_id
    service = AsyncMock()
    service.infer_for_entity.return_value = InferenceRead(entity_id=entity_id, relations_by_kind={}, claim_inferences=[])
    stamp = {"value": 7}

    async def fake_stamp(db):
        return stamp["value"]

    monkeypatch.setattr(inferences, "graph_stamp", fake_stamp)
    monkeypatch.setattr(inferences, "READINGS", ReadingCache())
    app.dependency_overrides[get_entity_service] = lambda: entity_service
    app.dependency_overrides[get_inference_service] = lambda: service
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            first = await client.get("/api/inferences/entity/fibromyalgia")
            second = await client.get("/api/inferences/entity/fibromyalgia")
            assert service.infer_for_entity.await_count == 1
            expected = InferenceRead(entity_id=entity_id, relations_by_kind={}, claim_inferences=[]).model_dump(mode="json")
            assert first.json() == second.json() == expected
            scoped = await client.get('/api/inferences/entity/fibromyalgia?scope={"population":"adults"}')
            assert scoped.status_code == 200 and service.infer_for_entity.await_count == 2  # other scope, other entry
            stamp["value"] = 8  # a write on the graph
            await client.get("/api/inferences/entity/fibromyalgia")
            assert service.infer_for_entity.await_count == 3
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_claim_explanation_is_cached_like_readings(monkeypatch):
    from app.api import explain
    from app.api.inference_dependencies import get_explanation_service

    entity_service = AsyncMock()
    entity_service.resolve_ref_to_id.return_value = uuid4()
    service = AsyncMock()
    service.explain_claim.return_value = object()

    class FakeAdapter:
        def dump_json(self, value, by_alias=True):
            return b'{"explained": true}'

    async def fake_stamp(db):
        return 3

    monkeypatch.setattr(explain, "_EXPLANATION", FakeAdapter())
    monkeypatch.setattr(explain, "graph_stamp", fake_stamp)
    monkeypatch.setattr(explain, "READINGS", ReadingCache())
    app.dependency_overrides[get_entity_service] = lambda: entity_service
    app.dependency_overrides[get_explanation_service] = lambda: service
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            for _ in range(2):
                response = await client.get("/api/explain/claim/fibromyalgia/claim-1")
                assert response.status_code == 200 and response.json() == {"explained": True}
            assert service.explain_claim.await_count == 1
            await client.get("/api/explain/claim/fibromyalgia/claim-2")
            assert service.explain_claim.await_count == 2  # another claim, another entry
            service.explain_claim.side_effect = ValueError
            missing = await client.get("/api/explain/claim/fibromyalgia/claim-3")
            assert missing.status_code == 404
    finally:
        app.dependency_overrides.clear()
