"""Reversible split of compound entities (TODO-graph-consolidation.md, phase 2)."""
import pytest
from sqlalchemy import select

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.schemas.entity import EntityWrite
from app.schemas.relation import RelationWrite, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services.entity_decomposition_service import DecompositionConflict, EntityDecompositionService
from app.services.entity_service import EntityService
from app.services.entity_subsumption_service import EntitySubsumptionService
from app.services.inference.claims import group_claims
from app.services.relation_service import RelationService
from app.services.source_service import SourceService


async def _graph(db, *slugs):
    service = EntityService(db)
    entities = {slug: await service.create(EntityWrite(slug=slug)) for slug in slugs}
    source = await SourceService(db).create(SourceWrite(kind="study", title="T", url="https://example.com/t"))
    return entities, source


async def _relation(db, source, roles, scope=None):
    return await RelationService(db).create(
        RelationWrite(
            source_id=source.id, kind="treats", direction="supports", confidence=0.8, scope=scope,
            roles=[RoleRevisionWrite(entity_id=e.id, role_type=r) for r, e in roles],
        )
    )


async def _current(db, relation_id):
    revision = (
        await db.execute(
            select(RelationRevision).where(RelationRevision.relation_id == relation_id, RelationRevision.is_current.is_(True))
        )
    ).scalar_one()
    roles = (
        await db.execute(select(RelationRoleRevision).where(RelationRoleRevision.relation_revision_id == revision.id))
    ).scalars().all()
    return revision, {(r.role_type, r.entity_id) for r in roles}


async def _slug_is_current(db, slug):
    return (
        await db.execute(select(EntityRevision.id).where(EntityRevision.slug == slug, EntityRevision.is_current.is_(True)))
    ).first() is not None


@pytest.mark.asyncio
class TestDecompose:
    async def test_split_moves_roles_and_writes_the_subgroup(self, db_session):
        e, src = await _graph(db_session, "duloxetine", "pain", "abdominal-pain")
        rel = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["abdominal-pain"])],
                              scope={"timeframe": "3 months"})
        await db_session.commit()

        record = await EntityDecompositionService(db_session).decompose(
            e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value=" Abdominal", run_label="t"
        )
        await db_session.commit()

        revision, roles = await _current(db_session, rel.id)
        assert ("target", e["pain"].id) in roles and ("target", e["abdominal-pain"].id) not in roles
        assert revision.scope == {"timeframe": "3 months", "subgroup.target.location": "abdominal"}
        assert (await db_session.get(Entity, e["abdominal-pain"].id)).is_merged is True
        assert not await _slug_is_current(db_session, "abdominal-pain")
        assert record.source_slug == "abdominal-pain" and len(record.moved_roles) == 1

    async def test_split_findings_stay_a_separate_claim(self, db_session):
        e, src = await _graph(db_session, "duloxetine", "pain", "abdominal-pain")
        plain = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["pain"])])
        split = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["abdominal-pain"])])
        await db_session.commit()
        await EntityDecompositionService(db_session).decompose(
            e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value="abdominal"
        )
        await db_session.commit()

        relations = [await RelationService(db_session).get(r.id) for r in (plain, split)]
        claims = group_claims(relations, {})
        assert len(claims) == 2
        assert sorted(len(c.qualifiers) for c in claims) == [0, 1]

    async def test_conflicts_refuse_the_whole_split(self, db_session):
        e, src = await _graph(db_session, "duloxetine", "pain", "abdominal-pain", "back-pain")
        # head already in the same role of a relation that names the compound too
        await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["abdominal-pain"]), ("target", e["pain"])])
        await db_session.commit()
        service = EntityDecompositionService(db_session)
        with pytest.raises(DecompositionConflict):
            await service.decompose(e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value="abdominal")
        await db_session.rollback()
        assert (await db_session.get(Entity, e["abdominal-pain"].id)).is_merged is False

        with pytest.raises(DecompositionConflict):  # unknown qualifier
            await service.decompose(e["back-pain"].id, e["pain"].id, qualifier_key="mood", qualifier_value="x")

    async def test_existing_subgroup_key_is_not_overwritten(self, db_session):
        e, src = await _graph(db_session, "duloxetine", "pain", "abdominal-pain")
        await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["abdominal-pain"])],
                        scope={"subgroup.target.location": "pelvic"})
        await db_session.commit()
        with pytest.raises(DecompositionConflict):
            await EntityDecompositionService(db_session).decompose(
                e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value="abdominal"
            )


@pytest.mark.asyncio
class TestUndo:
    async def test_undo_restores_everything(self, db_session):
        e, src = await _graph(db_session, "duloxetine", "pain", "abdominal-pain", "visceral-pain")
        rel = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["abdominal-pain"])],
                              scope={"timeframe": "3 months"})
        bare = await _relation(db_session, src, [("agent", e["abdominal-pain"]), ("target", e["duloxetine"])])
        hierarchy = EntitySubsumptionService(db_session)
        await hierarchy.add_link(e["abdominal-pain"].id, e["visceral-pain"].id, origin="manual")
        await db_session.commit()
        service = EntityDecompositionService(db_session)
        record = await service.decompose(e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value="abdominal")
        await db_session.commit()
        assert [p.slug for p in await hierarchy.parents(e["pain"].id)] == ["visceral-pain"]

        result = await service.undo(record.id, note="test")
        await db_session.commit()

        assert result.roles_restored == 2 and result.roles_skipped == 0
        revision, roles = await _current(db_session, rel.id)
        assert ("target", e["abdominal-pain"].id) in roles
        assert revision.scope == {"timeframe": "3 months"}
        bare_revision, _ = await _current(db_session, bare.id)
        assert bare_revision.scope is None
        assert (await db_session.get(Entity, e["abdominal-pain"].id)).is_merged is False
        assert await _slug_is_current(db_session, "abdominal-pain")
        assert [p.slug for p in await hierarchy.parents(e["abdominal-pain"].id)] == ["visceral-pain"]
        assert await hierarchy.parents(e["pain"].id) == []
        assert record.undone_at is not None
        with pytest.raises(DecompositionConflict):
            await service.undo(record.id)

    async def test_undo_skips_relations_revised_since(self, db_session):
        e, src = await _graph(db_session, "duloxetine", "pain", "abdominal-pain")
        rel = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["abdominal-pain"])])
        await db_session.commit()
        service = EntityDecompositionService(db_session)
        record = await service.decompose(e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value="abdominal")
        await db_session.commit()
        revision, _ = await _current(db_session, rel.id)
        revision.is_current = False  # the relation was revised after the split
        await db_session.commit()

        result = await service.undo(record.id)
        assert (result.roles_restored, result.roles_skipped) == (0, 1)

    async def test_undo_refused_when_the_slug_was_reused(self, db_session):
        e, _ = await _graph(db_session, "pain", "abdominal-pain")
        service = EntityDecompositionService(db_session)
        record = await service.decompose(e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value="abdominal")
        await db_session.commit()
        await EntityService(db_session).create(EntityWrite(slug="abdominal-pain"))
        with pytest.raises(DecompositionConflict):
            await service.undo(record.id)


@pytest.mark.asyncio
async def test_outcome_measure_is_pooled_and_never_overwritten(db_session):
    e, src = await _graph(db_session, "duloxetine", "sleep", "sleep-quality")
    a = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["sleep-quality"])])
    b = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["sleep-quality"])],
                        scope={"outcome_measure": "PSQI"})
    await db_session.commit()
    service = EntityDecompositionService(db_session)
    record = await service.decompose(e["sleep-quality"].id, e["sleep"].id, qualifier_key="outcome_measure", qualifier_value="quality")
    await db_session.commit()
    assert (await _current(db_session, a.id))[0].scope == {"outcome_measure": "quality"}
    assert (await _current(db_session, b.id))[0].scope == {"outcome_measure": "PSQI"}
    claims = group_claims([await RelationService(db_session).get(r.id) for r in (a, b)], {})
    assert len(claims) == 1  # pooled: outcome_measure is outside the claim identity

    await service.undo(record.id)
    await db_session.commit()
    assert (await _current(db_session, a.id))[0].scope is None
    assert (await _current(db_session, b.id))[0].scope == {"outcome_measure": "PSQI"}


def _undo_script():
    import importlib.util
    from pathlib import Path

    path = Path(__file__).resolve().parents[1] / "scripts" / "undo_consolidation.py"
    spec = importlib.util.spec_from_file_location("undo_consolidation", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.mark.asyncio
async def test_undo_script_reverts_a_whole_run_and_only_that_run(db_session):
    e, src = await _graph(
        db_session, "duloxetine", "pain", "postsurgical-pain", "chronic-postsurgical-pain", "back-pain", "severe-back-pain"
    )
    chained = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["chronic-postsurgical-pain"])])
    other = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["severe-back-pain"])])
    await db_session.commit()
    service = EntityDecompositionService(db_session)
    hierarchy = EntitySubsumptionService(db_session)
    # run "r1": a chain (compound split onto a head that is split afterwards) + an is-a link
    await service.decompose(e["chronic-postsurgical-pain"].id, e["postsurgical-pain"].id,
                            qualifier_key="timeframe", qualifier_value="chronic", run_label="r1")
    await db_session.commit()
    await service.decompose(e["postsurgical-pain"].id, e["pain"].id,
                            qualifier_key="setting", qualifier_value="postsurgical", run_label="r1")
    await hierarchy.add_link(e["back-pain"].id, e["pain"].id, origin="consolidation", reason="r1: back + pain")
    # run "r2" stays
    await service.decompose(e["severe-back-pain"].id, e["back-pain"].id,
                            qualifier_key="severity", qualifier_value="severe", run_label="r2")
    await db_session.commit()
    revision, roles = await _current(db_session, chained.id)
    assert ("target", e["pain"].id) in roles
    assert revision.scope == {"subgroup.target.timeframe": "chronic", "subgroup.target.setting": "postsurgical"}

    undo = _undo_script()
    preview = await undo.undo_run(db_session, "r1", confirm=False)
    assert (preview["splits"], preview["links"]) == (2, 1)
    assert (await _current(db_session, chained.id))[1] == roles  # preview changes nothing

    summary = await undo.undo_run(db_session, "r1", confirm=True)
    assert summary["refused"] == [] and summary["roles_restored"] == 2

    revision, roles = await _current(db_session, chained.id)
    assert ("target", e["chronic-postsurgical-pain"].id) in roles and revision.scope is None
    assert await _slug_is_current(db_session, "postsurgical-pain")
    assert await hierarchy.parents(e["back-pain"].id) == []
    # r2 untouched
    revision, roles = await _current(db_session, other.id)
    assert ("target", e["back-pain"].id) in roles and revision.scope == {"subgroup.target.severity": "severe"}
