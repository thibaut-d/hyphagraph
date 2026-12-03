"""Reversible entity merges (TODO.md, "Synonym resolution of new entities")."""
import pytest
from sqlalchemy import select

from app.models.entity import Entity
from app.models.entity_merge_record import EntityMergeRecord
from app.models.entity_term import EntityTerm
from app.models.relation_role_revision import RelationRoleRevision
from app.services.entity_merge_service import EntityMergeService, MergeUndoConflict
from app.services.entity_subsumption_service import EntitySubsumptionService
from app.services.extraction_review.materialization import resolve_entity_id
from app.models.entity_revision import EntityRevision
from app.models.relation_revision import RelationRevision
from app.schemas.entity import EntityWrite
from app.schemas.relation import RelationWrite, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services.entity_service import EntityService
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


async def _record(db, source_id):
    return (
        await db.execute(select(EntityMergeRecord).where(EntityMergeRecord.source_entity_id == source_id))
    ).scalar_one()


async def _roles_snapshot(db):
    rows = (await db.execute(select(RelationRoleRevision))).scalars().all()
    return sorted((str(r.id), str(r.relation_revision_id), str(r.entity_id), r.role_type) for r in rows)


@pytest.mark.asyncio
class TestMergeUndo:
    async def test_merge_records_undo_data(self, db_session):
        e, src = await _graph(db_session, "duloxetine", "physical-pain", "pain")
        await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["physical-pain"])])
        await db_session.commit()

        await EntityMergeService(db_session).merge_entities(
            e["physical-pain"].id, e["pain"].id, run_label="syn-t", reason="synonym"
        )
        record = await _record(db_session, e["physical-pain"].id)
        assert record.run_label == "syn-t" and record.reason == "synonym"
        assert len(record.moved_role_ids) == 1 and record.removed_roles == []
        assert record.added_term_id is not None and record.source_revision_id is not None
        assert await resolve_entity_id(db_session, "physical-pain") == e["pain"].id

    async def test_undo_restores_roles_terms_and_slug_exactly(self, db_session):
        e, src = await _graph(db_session, "duloxetine", "physical-pain", "pain")
        moved = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["physical-pain"])])
        # Both entities in the same role of one relation: the source row is deleted by the merge.
        both = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["physical-pain"]),
                                                  ("target", e["pain"])])
        await db_session.commit()
        before = await _roles_snapshot(db_session)

        service = EntityMergeService(db_session)
        await service.merge_entities(e["physical-pain"].id, e["pain"].id, run_label="syn-t")
        record = await _record(db_session, e["physical-pain"].id)
        assert len(record.removed_roles) == 1

        result = await service.undo_merge(record.id, note="test")
        await db_session.commit()

        assert result.roles_restored == 2 and result.roles_skipped == 0
        assert await _roles_snapshot(db_session) == before
        assert (await db_session.get(Entity, e["physical-pain"].id)).is_merged is False
        assert await _slug_is_current(db_session, "physical-pain")
        assert (await db_session.get(EntityTerm, record.added_term_id)) is None
        assert record.undone_at is not None and record.undo_note == "test"
        assert await resolve_entity_id(db_session, "physical-pain") == e["physical-pain"].id
        _, roles = await _current(db_session, moved.id)
        assert ("target", e["physical-pain"].id) in roles
        _, roles = await _current(db_session, both.id)
        assert {("target", e["physical-pain"].id), ("target", e["pain"].id)} <= roles

    async def test_undo_restores_is_a_links(self, db_session):
        e, _ = await _graph(db_session, "physical-pain", "pain", "symptom")
        hierarchy = EntitySubsumptionService(db_session)
        link = await hierarchy.add_link(e["physical-pain"].id, e["symptom"].id, origin="manual")
        await db_session.commit()

        service = EntityMergeService(db_session)
        await service.merge_entities(e["physical-pain"].id, e["pain"].id)
        await db_session.refresh(link)
        assert link.child_entity_id == e["pain"].id

        await service.undo_merge((await _record(db_session, e["physical-pain"].id)).id)
        await db_session.commit()
        await db_session.refresh(link)
        assert link.child_entity_id == e["physical-pain"].id and link.is_active

    async def test_merge_again_after_undo(self, db_session):
        e, _ = await _graph(db_session, "physical-pain", "pain")
        await db_session.commit()
        service = EntityMergeService(db_session)
        await service.merge_entities(e["physical-pain"].id, e["pain"].id)
        await service.undo_merge((await _record(db_session, e["physical-pain"].id)).id)
        await db_session.commit()
        await service.merge_entities(e["physical-pain"].id, e["pain"].id)
        assert (await db_session.get(Entity, e["physical-pain"].id)).is_merged is True

    async def test_refused_when_target_merged_since_or_twice(self, db_session):
        e, _ = await _graph(db_session, "a-term", "b-term", "c-term")
        await db_session.commit()
        service = EntityMergeService(db_session)
        await service.merge_entities(e["a-term"].id, e["b-term"].id)
        await service.merge_entities(e["b-term"].id, e["c-term"].id)
        first = await _record(db_session, e["a-term"].id)
        with pytest.raises(MergeUndoConflict):
            await service.undo_merge(first.id)
        second = await _record(db_session, e["b-term"].id)
        await service.undo_merge(second.id)
        await service.undo_merge(first.id)
        await db_session.commit()
        with pytest.raises(MergeUndoConflict):
            await service.undo_merge(first.id)

    async def test_legacy_merge_cannot_be_undone(self, db_session):
        e, _ = await _graph(db_session, "a-term", "b-term")
        await db_session.commit()
        await EntityMergeService(db_session).merge_entities(e["a-term"].id, e["b-term"].id)
        record = await _record(db_session, e["a-term"].id)
        record.moved_role_ids = None
        await db_session.commit()
        with pytest.raises(MergeUndoConflict):
            await EntityMergeService(db_session).undo_merge(record.id)


def _undo_script():
    import importlib.util
    from pathlib import Path

    path = Path(__file__).resolve().parents[1] / "scripts" / "undo_consolidation.py"
    spec = importlib.util.spec_from_file_location("undo_consolidation_merges", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.mark.asyncio
async def test_undo_run_undoes_a_synonym_run_chain(db_session):
    e, src = await _graph(db_session, "duloxetine", "a-term", "b-term", "c-term", "d-term", "e-term")
    rel = await _relation(db_session, src, [("agent", e["duloxetine"]), ("target", e["a-term"])])
    await db_session.commit()
    before = await _roles_snapshot(db_session)
    service = EntityMergeService(db_session)
    await service.merge_entities(e["a-term"].id, e["b-term"].id, run_label="syn-1")
    await service.merge_entities(e["b-term"].id, e["c-term"].id, run_label="syn-1")
    await service.merge_entities(e["d-term"].id, e["e-term"].id, run_label="syn-2")

    undo = _undo_script()
    assert (await undo.undo_run(db_session, "syn-1", confirm=False))["merges"] == 2
    summary = await undo.undo_run(db_session, "syn-1", confirm=True)
    assert summary["refused"] == [] and summary["roles_restored"] == 2
    assert await _roles_snapshot(db_session) == before
    assert await _slug_is_current(db_session, "a-term") and await _slug_is_current(db_session, "b-term")
    assert (await db_session.get(Entity, e["d-term"].id)).is_merged  # other run untouched
    _, roles = await _current(db_session, rel.id)
    assert ("target", e["a-term"].id) in roles
