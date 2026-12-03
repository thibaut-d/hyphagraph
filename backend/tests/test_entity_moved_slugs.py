"""Old slugs of merged or split entities lead to where the entity now lives (GC-6)."""
import pytest
from httpx import ASGITransport, AsyncClient

from app.database import get_db
from app.main import app
from app.schemas.entity import EntityWrite
from app.services.entity_decomposition_service import EntityDecompositionService
from app.services.entity_merge_service import EntityMergeService
from app.services.entity_service import EntityService


async def _get(db_session, path):
    async def _db():
        yield db_session

    app.dependency_overrides[get_db] = _db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            return await client.get(path)
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_split_and_merged_slugs_resolve(db_session):
    service = EntityService(db_session)
    e = {s: await service.create(EntityWrite(slug=s)) for s in ("pain", "abdominal-pain", "pains", "belly-pain")}
    await EntityDecompositionService(db_session).decompose(
        e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value="abdominal"
    )
    await db_session.commit()
    await EntityMergeService(db_session).merge_entities(e["pains"].id, e["pain"].id)

    split = (await _get(db_session, "/api/entities/abdominal-pain")).json()
    assert split["slug"] == "pain"
    assert split["moved_from"] == {"slug": "abdominal-pain", "reason": "split", "qualifiers": {"location": "abdominal"}}

    merged = (await _get(db_session, "/api/entities/pains")).json()
    assert merged["slug"] == "pain" and merged["moved_from"]["reason"] == "merged"

    direct = (await _get(db_session, "/api/entities/pain")).json()
    assert direct["moved_from"] is None
    assert (await _get(db_session, "/api/entities/never-existed")).status_code == 404


@pytest.mark.asyncio
async def test_merge_target_split_later_is_followed(db_session):
    service = EntityService(db_session)
    e = {s: await service.create(EntityWrite(slug=s)) for s in ("pain", "abdominal-pain", "belly-pain")}
    await EntityMergeService(db_session).merge_entities(e["belly-pain"].id, e["abdominal-pain"].id)
    await EntityDecompositionService(db_session).decompose(
        e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value="abdominal"
    )
    await db_session.commit()
    data = (await _get(db_session, "/api/entities/belly-pain")).json()
    assert data["slug"] == "pain"
    assert data["moved_from"] == {"slug": "belly-pain", "reason": "split", "qualifiers": {"location": "abdominal"}}
