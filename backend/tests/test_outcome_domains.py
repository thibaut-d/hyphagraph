"""Outcome domain grid and entity links (TODO-outcome-domains.md, DOM-1)."""
import pytest

from app.schemas.entity import EntityWrite
from app.services.entity_service import EntityService
from app.services.outcome_domain_service import (
    OutcomeDomainConflict,
    OutcomeDomainService,
    domain_path,
    load_grid,
)


def test_grid_loads_with_sources_and_subdomains():
    grid = load_grid()
    assert {"pain", "sleep", "fatigue", "tenderness", "global_impression", "disposition"} <= set(grid)
    assert grid["pain"].origin == ("OMERACT", "IMMPACT")
    assert grid["sleep"].labels["fr"] == "Sommeil"
    assert domain_path("depression") == ["depression", "emotional_function"]
    assert "quality_of_life" not in grid  # a composite, not a domain


async def _entities(db, *slugs):
    service = EntityService(db)
    out = {slug: await service.create(EntityWrite(slug=slug)) for slug in slugs}
    await db.commit()
    return out


@pytest.mark.asyncio
class TestOutcomeDomainLinks:
    async def test_counted_link_is_unique_and_idempotent(self, db_session):
        e = await _entities(db_session, "sleep-quality")
        service = OutcomeDomainService(db_session)
        first = await service.link(e["sleep-quality"].id, "sleep", "aspect", origin="classification", run_label="d1")
        again = await service.link(e["sleep-quality"].id, "sleep", "aspect", origin="classification")
        assert again.id == first.id
        with pytest.raises(OutcomeDomainConflict):
            await service.link(e["sleep-quality"].id, "fatigue", "aspect", origin="classification")
        with pytest.raises(OutcomeDomainConflict):
            await service.link_composite(e["sleep-quality"].id, ["sleep", "fatigue"], origin="classification")

    async def test_composite_covers_two_or_more_and_never_counts(self, db_session):
        e = await _entities(db_session, "fiq")
        service = OutcomeDomainService(db_session)
        with pytest.raises(OutcomeDomainConflict):
            await service.link_composite(e["fiq"].id, ["pain"], origin="classification")
        rows = await service.link_composite(e["fiq"].id, ["pain", "fatigue", "sleep"], origin="classification")
        assert {r.link_type for r in rows} == {"covers"} and len(rows) == 3
        with pytest.raises(OutcomeDomainConflict):
            await service.link(e["fiq"].id, "pain", "instrument", origin="classification")

    async def test_unknown_domain_or_link_type_refused(self, db_session):
        e = await _entities(db_session, "psqi")
        service = OutcomeDomainService(db_session)
        with pytest.raises(OutcomeDomainConflict):
            await service.link(e["psqi"].id, "quality_of_life", "instrument", origin="classification")
        with pytest.raises(OutcomeDomainConflict):
            await service.link(e["psqi"].id, "sleep", "covers", origin="classification")
        with pytest.raises(OutcomeDomainConflict):
            await service.link(e["psqi"].id, "sleep", "instrument", origin="guess")

    async def test_deactivate_run_then_relink(self, db_session):
        e = await _entities(db_session, "psqi", "fatigue-severity")
        service = OutcomeDomainService(db_session)
        await service.link(e["psqi"].id, "sleep", "instrument", origin="classification", run_label="d1")
        await service.link(e["fatigue-severity"].id, "fatigue", "aspect", origin="classification", run_label="d2")
        assert await service.deactivate_run("d1", reason="undo") == 1
        links = await service.active_links([e["psqi"].id, e["fatigue-severity"].id])
        assert e["psqi"].id not in links and len(links[e["fatigue-severity"].id]) == 1
        await service.link(e["psqi"].id, "pain", "instrument", origin="manual")
        await db_session.commit()
