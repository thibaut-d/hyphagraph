"""Extraction does not recreate compounds that graph consolidation split (GC-4)."""
from uuid import uuid4

import pytest
from sqlalchemy import func, select

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.models.staged_extraction import ExtractionStatus, ExtractionType, StagedExtraction
from app.services.entity_decomposition_service import EntityDecompositionService
from app.services.entity_subsumption_service import EntitySubsumptionService
from app.services.extraction_review.auto_commit import run_auto_commit
from app.services.extraction_review.compound_resolution import learned_modifiers, resolve_compound


async def _entity(db, slug):
    entity = Entity(id=uuid4())
    db.add(entity)
    await db.flush()
    db.add(EntityRevision(entity_id=entity.id, slug=slug, is_current=True, status="confirmed"))
    await db.flush()
    return entity.id


async def _split(db, compound, head, key, value):
    ids = {s: await _entity(db, s) for s in (compound,)}
    head_id = (await db.execute(
        select(EntityRevision.entity_id).where(EntityRevision.slug == head, EntityRevision.is_current.is_(True))
    )).scalar_one_or_none() or await _entity(db, head)
    await EntityDecompositionService(db).decompose(ids[compound], head_id, qualifier_key=key, qualifier_value=value)
    return head_id


async def _source(db):
    source = Source(id=uuid4())
    db.add(source)
    await db.flush()
    db.add(SourceRevision(source_id=source.id, kind="study", title="Study", url="https://x", is_current=True))
    await db.flush()
    return source.id


def _staged(source_id, extraction_type, data):
    return StagedExtraction(
        id=uuid4(), extraction_type=extraction_type, status=ExtractionStatus.PENDING, source_id=source_id,
        extraction_data=data, validation_score=1.0, confidence_adjustment=1.0, validation_flags=[],
        auto_commit_eligible=True, llm_model="test-model",
    )


def _entity_data(slug, category="symptom"):
    return {"slug": slug, "summary": None, "category": category, "confidence": "high", "text_span": slug}


async def _commit_relation(db, roles, scope=None):
    source_id = await _source(db)
    data = {"relation_type": "treats", "roles": roles, "confidence": "high", "text_span": "x"}
    if scope:
        data["scope"] = scope
    db.add(_staged(source_id, ExtractionType.RELATION, data))
    await db.flush()
    db.add_all([_staged(source_id, ExtractionType.ENTITY, _entity_data(r["entity_slug"])) for r in roles])
    await db.commit()
    await run_auto_commit(db, auto_commit_threshold=0.9)
    revision = (await db.execute(select(RelationRevision).where(RelationRevision.is_current.is_(True)))).scalars().all()[-1]
    role_rows = (await db.execute(
        select(RelationRoleRevision).where(RelationRoleRevision.relation_revision_id == revision.id)
    )).scalars().all()
    return revision, {(r.role_type, r.entity_id) for r in role_rows}


async def _count_slug(db, slug):
    return await db.scalar(select(func.count()).select_from(EntityRevision).where(
        EntityRevision.slug == slug, EntityRevision.is_current.is_(True)))


@pytest.mark.asyncio
async def test_split_compound_resolves_to_head_with_its_qualifier(db_session):
    await _entity(db_session, "duloxetine")
    pain = await _split(db_session, "abdominal-pain", "pain", "location", "abdominal")
    await db_session.commit()

    revision, roles = await _commit_relation(
        db_session,
        [{"entity_slug": "duloxetine", "role_type": "agent"}, {"entity_slug": "abdominal-pain", "role_type": "target"}],
        scope={"timeframe": "8 weeks"},
    )
    assert ("target", pain) in roles
    assert revision.scope["subgroup.target.location"] == "abdominal"
    assert revision.scope["timeframe"] == "8 weeks"
    assert await _count_slug(db_session, "abdominal-pain") == 0  # not recreated


@pytest.mark.asyncio
async def test_chains_are_followed(db_session):
    head = await _entity(db_session, "pain")
    middle = await _entity(db_session, "postsurgical-pain")
    compound = await _entity(db_session, "chronic-postsurgical-pain")
    service = EntityDecompositionService(db_session)
    await service.decompose(compound, middle, qualifier_key="timeframe", qualifier_value="chronic")
    await service.decompose(middle, head, qualifier_key="setting", qualifier_value="postsurgical")
    await db_session.commit()
    found = await resolve_compound(db_session, "chronic-postsurgical-pain")
    assert found.entity_id == head
    assert set(found.qualifiers) == {("timeframe", "chronic"), ("setting", "postsurgical")}


@pytest.mark.asyncio
async def test_learned_modifier_applies_to_new_compounds_only_when_safe(db_session):
    await _entity(db_session, "fatigue")
    await _split(db_session, "severe-pain", "pain", "severity", "severe")
    await _split(db_session, "severe-nausea", "nausea", "severity", "severe")
    # "lumbar": split once, and kept once as a subtype -> never learned
    await _split(db_session, "lumbar-pain", "pain", "location", "lumbar")
    spine = await _entity(db_session, "spine-pain")
    lumbar_spine = await _entity(db_session, "lumbar-spine-pain")
    await EntitySubsumptionService(db_session).add_link(lumbar_spine, spine, origin="manual")
    # outcome measures are never learned
    await _split(db_session, "global-health", "health", "outcome_measure", "global")
    await _split(db_session, "global-function", "function", "outcome_measure", "global")
    await db_session.commit()

    assert set(await learned_modifiers(db_session)) == {"severe"}
    found = await resolve_compound(db_session, "severe-fatigue")
    assert found.via == "modifier" and found.qualifiers == (("severity", "severe"),)
    assert await resolve_compound(db_session, "severe-headache") is None  # no "headache" entity
    assert await resolve_compound(db_session, "lumbar-fatigue") is None


@pytest.mark.asyncio
async def test_existing_entity_always_wins(db_session):
    await _split(db_session, "severe-pain", "pain", "severity", "severe")
    await _split(db_session, "severe-nausea", "nausea", "severity", "severe")
    kept = await _entity(db_session, "severe-fatigue")  # exists: never rewritten
    await _entity(db_session, "fatigue")
    await _entity(db_session, "duloxetine")
    await db_session.commit()
    _, roles = await _commit_relation(
        db_session,
        [{"entity_slug": "duloxetine", "role_type": "agent"}, {"entity_slug": "severe-fatigue", "role_type": "target"}],
    )
    assert ("target", kept) in roles


@pytest.mark.asyncio
async def test_existing_qualifier_is_not_overwritten_and_head_twice_is_not_qualified(db_session):
    await _entity(db_session, "duloxetine")
    pain = await _split(db_session, "abdominal-pain", "pain", "location", "abdominal")
    await db_session.commit()
    revision, roles = await _commit_relation(
        db_session,
        [{"entity_slug": "duloxetine", "role_type": "agent"}, {"entity_slug": "pain", "role_type": "target"},
         {"entity_slug": "abdominal-pain", "role_type": "target"}],
    )
    assert roles == {("agent", next(r[1] for r in roles if r[0] == "agent")), ("target", pain)}
    assert "subgroup.target.location" not in (revision.scope or {})
