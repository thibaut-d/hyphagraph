"""
Sorting of the entity and source lists (default: most relations first) and
deterministic pagination.
"""
import pytest

from app.schemas.entity import EntityWrite
from app.schemas.filters import EntityFilters, SourceFilters
from app.schemas.relation import RelationWrite, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services.entity_service import EntityService
from app.services.relation_service import RelationService
from app.services.source_service import SourceService


async def _graph(db_session):
    """Entities with 3, 2, 1 and 0 relations; two sources with 2 and 1 relations."""
    entities = EntityService(db_session)
    sources = SourceService(db_session)
    relations = RelationService(db_session)

    hub = await entities.create(EntityWrite(slug="b-hub"))
    leaf = await entities.create(EntityWrite(slug="c-leaf"))
    lonely = await entities.create(EntityWrite(slug="a-lonely"))
    other = await entities.create(EntityWrite(slug="d-other"))

    busy = await sources.create(SourceWrite(
        kind="study", title="Zeta study", year=2015, url="https://example.com/z", trust_level=0.6,
    ))
    quiet = await sources.create(SourceWrite(
        kind="study", title="Alpha study", year=2024, url="https://example.com/a", trust_level=0.9,
    ))

    def link(source_id, *entity_ids):
        return relations.create(RelationWrite(
            source_id=source_id,
            kind="effect",
            direction="supports",
            confidence=0.8,
            roles=[RoleRevisionWrite(entity_id=e, role_type=f"role{i}") for i, e in enumerate(entity_ids)],
        ))

    await link(busy.id, hub.id, leaf.id)
    await link(busy.id, hub.id, other.id)
    await link(quiet.id, hub.id, other.id)
    return {"hub": hub, "leaf": leaf, "lonely": lonely, "other": other, "busy": busy, "quiet": quiet}


@pytest.mark.asyncio
class TestEntityListSorting:
    async def test_default_puts_entities_with_most_relations_first(self, db_session):
        await _graph(db_session)
        items, total = await EntityService(db_session).list_all(filters=EntityFilters())
        assert total == 4
        assert [e.slug for e in items] == ["b-hub", "d-other", "c-leaf", "a-lonely"]
        assert [e.relation_count for e in items] == [3, 2, 1, 0]

    async def test_name_sort(self, db_session):
        await _graph(db_session)
        items, _ = await EntityService(db_session).list_all(filters=EntityFilters(sort="name"))
        assert [e.slug for e in items] == ["a-lonely", "b-hub", "c-leaf", "d-other"]

    async def test_recent_sort_puts_newest_first(self, db_session):
        await _graph(db_session)
        items, _ = await EntityService(db_session).list_all(filters=EntityFilters(sort="recent"))
        created = [e.created_at for e in items]
        assert created == sorted(created, reverse=True)

    async def test_pages_do_not_overlap(self, db_session):
        await _graph(db_session)
        service = EntityService(db_session)
        first, _ = await service.list_all(filters=EntityFilters(limit=2, offset=0))
        second, _ = await service.list_all(filters=EntityFilters(limit=2, offset=2))
        assert {e.id for e in first}.isdisjoint({e.id for e in second})
        assert len(first) + len(second) == 4

    async def test_rejects_unknown_sort(self):
        with pytest.raises(ValueError):
            EntityFilters(sort="popularity")


@pytest.mark.asyncio
class TestSourceListSorting:
    async def test_default_puts_most_used_sources_first(self, db_session):
        await _graph(db_session)
        items, _ = await SourceService(db_session).list_all(filters=SourceFilters())
        assert [s.title for s in items] == ["Zeta study", "Alpha study"]
        assert [s.graph_usage_count for s in items] == [2, 1]

    @pytest.mark.parametrize(
        ("sort", "expected"),
        [
            ("year", ["Alpha study", "Zeta study"]),
            ("authority", ["Alpha study", "Zeta study"]),
            ("title", ["Alpha study", "Zeta study"]),
        ],
    )
    async def test_other_orders(self, db_session, sort, expected):
        await _graph(db_session)
        items, _ = await SourceService(db_session).list_all(filters=SourceFilters(sort=sort))
        assert [s.title for s in items] == expected
