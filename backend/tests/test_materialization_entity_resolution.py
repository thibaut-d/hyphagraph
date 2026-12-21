"""Materializing extractions links to existing entities instead of duplicating them."""
from uuid import uuid4

import pytest
from sqlalchemy import func, select

from app.models.entity import Entity
from app.models.entity_merge_record import EntityMergeRecord
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.models.relation_role_revision import RelationRoleRevision
from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.models.staged_extraction import ExtractionStatus, ExtractionType, StagedExtraction
from app.services.extraction_review.auto_commit import run_auto_commit
from app.services.extraction_review.materialization import materialize_entity, resolve_entity_id


async def _entity(db, slug, *, merged=False):
    entity = Entity(id=uuid4(), is_merged=merged)
    db.add(entity)
    await db.flush()
    db.add(EntityRevision(entity_id=entity.id, slug=slug, is_current=True))
    await db.flush()
    return entity.id


async def _source(db):
    source = Source(id=uuid4())
    db.add(source)
    await db.flush()
    db.add(SourceRevision(source_id=source.id, kind="study", title="Study", url="https://x", is_current=True))
    await db.flush()
    return source.id


def _staged(source_id, extraction_type, data):
    return StagedExtraction(
        id=uuid4(),
        extraction_type=extraction_type,
        status=ExtractionStatus.PENDING,
        source_id=source_id,
        extraction_data=data,
        validation_score=1.0,
        confidence_adjustment=1.0,
        validation_flags=[],
        auto_commit_eligible=True,
        llm_model="claude-opus-5-5",
    )


def _entity_data(slug, category="disease"):
    return {"slug": slug, "summary": None, "category": category, "confidence": "high", "text_span": slug}


@pytest.mark.asyncio
async def test_substance_use_disorder_is_not_exposure(db_session):
    exposure = await _entity(db_session, "opioid-use")
    slug = "opioid-use-disorder"
    assert await resolve_entity_id(db_session, slug) is None
    staged = _staged(await _source(db_session), ExtractionType.ENTITY, _entity_data(slug))
    db_session.add(staged)
    await db_session.flush()
    diagnosis = await materialize_entity(db_session, staged)
    assert diagnosis != exposure
    assert await resolve_entity_id(db_session, slug) == diagnosis


@pytest.mark.asyncio
async def test_existing_slug_is_reused(db_session):
    existing = await _entity(db_session, "fibromyalgia")
    source_id = await _source(db_session)
    staged = _staged(source_id, ExtractionType.ENTITY, _entity_data("fibromyalgia"))
    db_session.add(staged)
    await db_session.flush()

    assert await materialize_entity(db_session, staged) == existing
    count = await db_session.scalar(
        select(func.count()).select_from(EntityRevision).where(EntityRevision.slug == "fibromyalgia")
    )
    assert count == 1


@pytest.mark.asyncio
async def test_merged_slug_resolves_to_merge_target(db_session):
    old = await _entity(db_session, "fms", merged=True)
    target = await _entity(db_session, "fibromyalgia")
    db_session.add(EntityMergeRecord(source_entity_id=old, target_entity_id=target, source_slug="fms", target_slug="fibromyalgia"))
    await db_session.flush()

    assert await resolve_entity_id(db_session, "fms") == target


@pytest.mark.asyncio
async def test_exact_synonym_resolves(db_session):
    target = await _entity(db_session, "selective-serotonin-reuptake-inhibitors")
    db_session.add(EntityTerm(entity_id=target, term="SSRIs", language="en"))
    await db_session.flush()

    assert await resolve_entity_id(db_session, "ssris") == target
    assert await resolve_entity_id(db_session, "unknown-thing") is None


@pytest.mark.asyncio
async def test_auto_commit_materializes_entities_before_relations(db_session):
    source_id = await _source(db_session)
    relation = _staged(source_id, ExtractionType.RELATION, {
        "relation_type": "treats",
        "roles": [{"entity_slug": "duloxetine", "role_type": "agent"}, {"entity_slug": "pain", "role_type": "target"}],
        "confidence": "high",
        "text_span": "Duloxetine reduced pain.",
    })
    db_session.add(relation)  # staged first, but must be materialized last
    await db_session.flush()
    db_session.add_all([
        _staged(source_id, ExtractionType.ENTITY, _entity_data("duloxetine", "drug")),
        _staged(source_id, ExtractionType.ENTITY, _entity_data("pain", "symptom")),
    ])
    await db_session.commit()

    result = await run_auto_commit(db_session, auto_commit_threshold=0.9)

    assert result.auto_committed == 3
    roles = await db_session.scalar(select(func.count()).select_from(RelationRoleRevision))
    assert roles == 2


@pytest.mark.asyncio
async def test_generic_disease_suffix_resolves_only_to_an_existing_base(db_session):
    target = await _entity(db_session, "fibromyalgia")

    assert await resolve_entity_id(db_session, "fibromyalgia-syndrome") == target
    assert await resolve_entity_id(db_session, "restless-legs-syndrome") is None


@pytest.mark.asyncio
async def test_new_entity_gets_its_display_category(db_session):
    from app.models.ui_category import UiCategory

    diseases = UiCategory(id=uuid4(), slug="diseases", labels={"en": "Diseases"}, order=1)
    db_session.add(diseases)
    source_id = await _source(db_session)
    staged = _staged(source_id, ExtractionType.ENTITY, _entity_data("endometriosis", "disease"))
    db_session.add(staged)
    await db_session.flush()

    entity_id = await materialize_entity(db_session, staged)

    revision = (
        await db_session.execute(select(EntityRevision).where(EntityRevision.entity_id == entity_id))
    ).scalar_one()
    assert revision.ui_category_id == diseases.id


@pytest.mark.asyncio
async def test_relation_waits_when_a_participant_is_not_eligible(db_session):
    source_id = await _source(db_session)
    uncertain_entity = _staged(source_id, ExtractionType.ENTITY, _entity_data("mystery-drug", "drug"))
    uncertain_entity.auto_commit_eligible = False
    db_session.add_all([
        uncertain_entity,
        _staged(source_id, ExtractionType.ENTITY, _entity_data("pain", "symptom")),
        _staged(source_id, ExtractionType.RELATION, {
            "relation_type": "treats",
            "roles": [{"entity_slug": "mystery-drug", "role_type": "agent"}, {"entity_slug": "pain", "role_type": "target"}],
            "confidence": "high",
            "text_span": "Mystery drug reduced pain.",
        }),
    ])
    await db_session.commit()

    result = await run_auto_commit(db_session, auto_commit_threshold=0.9)

    assert result.auto_committed == 0
    assert await db_session.scalar(select(func.count()).select_from(Entity)) == 0


@pytest.mark.asyncio
async def test_measured_outcome_resolves_to_existing_concept(db_session):
    pain = await _entity(db_session, "pain")

    assert await resolve_entity_id(db_session, "moderate-pain-relief") == pain
    assert await resolve_entity_id(db_session, "pain-interference") is None


@pytest.mark.asyncio
async def test_plural_slug_resolves_to_existing_singular(db_session):
    event = await _entity(db_session, "adverse-event")

    assert await resolve_entity_id(db_session, "adverse-events") == event


@pytest.mark.asyncio
async def test_hyphenation_variant_resolves(db_session):
    baduanjin = await _entity(db_session, "baduanjin")

    assert await resolve_entity_id(db_session, "ba-duan-jin") == baduanjin


def test_nul_characters_are_dropped_before_materialization():
    from app.services.extraction_review.materialization import _without_nul
    assert _without_nul({"a": "x\x00y", "b": ["\x00z", 1], "c": None}) == {"a": "xy", "b": ["z", 1], "c": None}


@pytest.mark.asyncio
async def test_a_failed_item_does_not_stop_the_batch(db_session):
    """Prod 2026-12-04: entity slug "o3" failed validation; the rollback expired every loaded
    item and the next attribute read crashed the whole batch (MissingGreenlet)."""
    source_id = await _source(db_session)

    def relation(agent, target):
        return _staged(source_id, ExtractionType.RELATION, {
            "relation_type": "treats",
            "roles": [{"entity_slug": agent, "role_type": "agent"}, {"entity_slug": target, "role_type": "target"}],
            "confidence": "high", "text_span": f"{agent} reduced {target}.",
        })

    db_session.add_all([relation("o3", "pain"), relation("duloxetine", "fatigue")])
    await db_session.flush()
    db_session.add_all([
        _staged(source_id, ExtractionType.ENTITY, _entity_data("o3", "drug")),
        _staged(source_id, ExtractionType.ENTITY, _entity_data("pain", "symptom")),
        _staged(source_id, ExtractionType.ENTITY, _entity_data("duloxetine", "drug")),
        _staged(source_id, ExtractionType.ENTITY, _entity_data("fatigue", "symptom")),
    ])
    await db_session.commit()

    result = await run_auto_commit(db_session, auto_commit_threshold=0.9)

    assert result.failed == 1 and result.auto_committed == 3  # duloxetine, fatigue, relation
