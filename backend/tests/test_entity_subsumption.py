"""
"Child is a kind of parent" links between entities (TODO-graph-consolidation.md, phase 1).
"""
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.database import get_db
from app.main import app
from app.models.entity_subsumption import EntitySubsumption
from app.schemas.entity import EntityWrite
from app.services.entity_merge_service import EntityMergeService
from app.services.entity_service import EntityService
from app.services.entity_subsumption_service import EntitySubsumptionService
from app.utils.errors import EntityNotFoundException, ValidationException


async def _entities(db_session, *slugs):
    service = EntityService(db_session)
    return {slug: await service.create(EntityWrite(slug=slug)) for slug in slugs}


def _slugs(links):
    return [link.slug for link in links]


@pytest.mark.asyncio
class TestEntitySubsumption:
    async def test_link_reads_both_ways(self, db_session):
        e = await _entities(db_session, "low-back-pain", "chronic-low-back-pain")
        service = EntitySubsumptionService(db_session)
        link = await service.add_link(
            e["chronic-low-back-pain"].id, e["low-back-pain"].id, origin="consolidation", reason="chronic + head"
        )
        await db_session.commit()

        assert _slugs(await service.parents(e["chronic-low-back-pain"].id)) == ["low-back-pain"]
        assert _slugs(await service.children(e["low-back-pain"].id)) == ["chronic-low-back-pain"]
        parent = (await service.parents(e["chronic-low-back-pain"].id))[0]
        assert parent.link_id == link.id and parent.origin == "consolidation" and parent.reason == "chronic + head"

    async def test_adding_twice_returns_the_same_link(self, db_session):
        e = await _entities(db_session, "pain", "chronic-pain")
        service = EntitySubsumptionService(db_session)
        first = await service.add_link(e["chronic-pain"].id, e["pain"].id, origin="manual")
        second = await service.add_link(e["chronic-pain"].id, e["pain"].id, origin="manual")
        assert first.id == second.id

    async def test_rejects_self_link_and_unknown_origin(self, db_session):
        e = await _entities(db_session, "pain")
        service = EntitySubsumptionService(db_session)
        with pytest.raises(ValidationException):
            await service.add_link(e["pain"].id, e["pain"].id, origin="manual")
        e2 = await _entities(db_session, "chronic-pain")
        with pytest.raises(ValidationException):
            await service.add_link(e2["chronic-pain"].id, e["pain"].id, origin="llm-guess")

    async def test_rejects_cycles(self, db_session):
        e = await _entities(db_session, "pain", "back-pain", "low-back-pain")
        service = EntitySubsumptionService(db_session)
        await service.add_link(e["low-back-pain"].id, e["back-pain"].id, origin="manual")
        await service.add_link(e["back-pain"].id, e["pain"].id, origin="manual")
        with pytest.raises(ValidationException):
            await service.add_link(e["pain"].id, e["low-back-pain"].id, origin="manual")

    async def test_several_parents_and_transitive_walks(self, db_session):
        e = await _entities(db_session, "pain", "chronic-pain", "low-back-pain", "chronic-low-back-pain")
        service = EntitySubsumptionService(db_session)
        await service.add_link(e["chronic-low-back-pain"].id, e["low-back-pain"].id, origin="manual")
        await service.add_link(e["chronic-low-back-pain"].id, e["chronic-pain"].id, origin="manual")
        await service.add_link(e["chronic-pain"].id, e["pain"].id, origin="manual")
        await service.add_link(e["low-back-pain"].id, e["pain"].id, origin="manual")

        assert await service.ancestor_ids(e["chronic-low-back-pain"].id) == {
            e["low-back-pain"].id, e["chronic-pain"].id, e["pain"].id
        }
        assert await service.descendant_ids(e["pain"].id) == {
            e["chronic-pain"].id, e["low-back-pain"].id, e["chronic-low-back-pain"].id
        }

    async def test_deactivation_keeps_history_and_allows_relinking(self, db_session):
        e = await _entities(db_session, "pain", "chronic-pain")
        service = EntitySubsumptionService(db_session)
        link = await service.add_link(e["chronic-pain"].id, e["pain"].id, origin="consolidation")
        await service.deactivate_link(link.id, reason="wrong parent")
        assert await service.parents(e["chronic-pain"].id) == []

        relinked = await service.add_link(e["chronic-pain"].id, e["pain"].id, origin="manual")
        assert relinked.id != link.id
        rows = (await db_session.execute(select(EntitySubsumption))).scalars().all()
        assert sorted((r.is_active, r.deactivation_reason) for r in rows) == [(False, "wrong parent"), (True, None)]

    async def test_rejects_merged_entities(self, db_session):
        e = await _entities(db_session, "pain", "chronic-pain", "persistent-pain")
        await EntityMergeService(db_session).merge_entities(e["persistent-pain"].id, e["chronic-pain"].id)
        with pytest.raises(EntityNotFoundException):
            await EntitySubsumptionService(db_session).add_link(e["persistent-pain"].id, e["pain"].id, origin="manual")


@pytest.mark.asyncio
class TestHierarchyFollowsMerges:
    async def test_merged_child_link_moves_to_the_surviving_entity(self, db_session):
        e = await _entities(db_session, "pain", "chronic-pain", "persistent-pain")
        service = EntitySubsumptionService(db_session)
        await service.add_link(e["persistent-pain"].id, e["pain"].id, origin="consolidation")
        await db_session.commit()

        await EntityMergeService(db_session).merge_entities(e["persistent-pain"].id, e["chronic-pain"].id)
        assert _slugs(await service.parents(e["chronic-pain"].id)) == ["pain"]
        assert _slugs(await service.children(e["pain"].id)) == ["chronic-pain"]

    async def test_merged_parent_hands_its_children_over(self, db_session):
        e = await _entities(db_session, "pain", "pain-syndrome", "chronic-pain")
        service = EntitySubsumptionService(db_session)
        await service.add_link(e["chronic-pain"].id, e["pain-syndrome"].id, origin="consolidation")
        await db_session.commit()

        await EntityMergeService(db_session).merge_entities(e["pain-syndrome"].id, e["pain"].id)
        assert _slugs(await service.parents(e["chronic-pain"].id)) == ["pain"]

    async def test_merging_a_child_into_its_parent_retires_the_link(self, db_session):
        e = await _entities(db_session, "pain", "pains")
        service = EntitySubsumptionService(db_session)
        await service.add_link(e["pains"].id, e["pain"].id, origin="consolidation")
        await db_session.commit()

        await EntityMergeService(db_session).merge_entities(e["pains"].id, e["pain"].id)
        assert await service.children(e["pain"].id) == []
        link = (await db_session.execute(select(EntitySubsumption))).scalar_one()
        assert link.is_active is False and link.deactivation_reason.startswith("merged into")

    async def test_duplicate_after_merge_is_retired_not_duplicated(self, db_session):
        e = await _entities(db_session, "pain", "chronic-pain", "persistent-pain")
        service = EntitySubsumptionService(db_session)
        await service.add_link(e["chronic-pain"].id, e["pain"].id, origin="manual")
        await service.add_link(e["persistent-pain"].id, e["pain"].id, origin="consolidation")
        await db_session.commit()

        await EntityMergeService(db_session).merge_entities(e["persistent-pain"].id, e["chronic-pain"].id)
        assert _slugs(await service.children(e["pain"].id)) == ["chronic-pain"]


@pytest.mark.asyncio
async def test_hierarchy_endpoint(db_session):
    e = await _entities(db_session, "low-back-pain", "chronic-low-back-pain", "acute-low-back-pain")
    service = EntitySubsumptionService(db_session)
    await service.add_link(e["chronic-low-back-pain"].id, e["low-back-pain"].id, origin="consolidation")
    await service.add_link(e["acute-low-back-pain"].id, e["low-back-pain"].id, origin="consolidation")
    await db_session.commit()

    async def _db():
        yield db_session

    app.dependency_overrides[get_db] = _db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/entities/low-back-pain/hierarchy")
            assert response.status_code == 200
            data = response.json()
            assert data["parents"] == []
            assert [c["slug"] for c in data["children"]] == ["acute-low-back-pain", "chronic-low-back-pain"]
            assert data["children"][0]["origin"] == "consolidation"

            child = await client.get("/api/entities/chronic-low-back-pain/hierarchy")
            assert [p["slug"] for p in child.json()["parents"]] == ["low-back-pain"]

            missing = await client.get("/api/entities/no-such-entity/hierarchy")
            assert missing.status_code == 404
    finally:
        app.dependency_overrides.clear()
