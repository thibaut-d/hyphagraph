"""Entities created by extraction get a display name per interface language."""
from uuid import uuid4

import pytest
from sqlalchemy import select

from app.llm.base import LLMError
from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.models.staged_extraction import ExtractionStatus, ExtractionType, StagedExtraction
from app.services.entity_display_name_service import fill_missing_display_names
from app.services.extraction_review.auto_commit import run_auto_commit
from app.services.extraction_review_service import ExtractionReviewService


class FakeLLM:
    def __init__(self, names=None, fail=False):
        self.names, self.fail, self.prompts = names or {}, fail, []

    async def generate_json(self, prompt, system_prompt=None, **kwargs):
        self.prompts.append(prompt)
        if self.fail:
            raise LLMError("down")
        return {"names": self.names}


async def _entity(db, slug):
    entity = Entity(id=uuid4())
    db.add(entity)
    await db.flush()
    db.add(EntityRevision(entity_id=entity.id, slug=slug, is_current=True))
    await db.flush()
    return entity.id


async def _display(db, entity_id):
    rows = await db.execute(
        select(EntityTerm.language, EntityTerm.term).where(
            EntityTerm.entity_id == entity_id, EntityTerm.is_display_name.is_(True)
        )
    )
    return dict(rows.all())


@pytest.mark.asyncio
async def test_missing_names_are_filled_per_language(db_session):
    ssris = await _entity(db_session, "selective-serotonin-reuptake-inhibitors")
    llm = FakeLLM({"selective-serotonin-reuptake-inhibitors": {"en": "SSRIs", "fr": "ISRS"}})

    assert await fill_missing_display_names(db_session, llm) == 2
    assert await _display(db_session, ssris) == {"en": "SSRIs", "fr": "ISRS"}


@pytest.mark.asyncio
async def test_existing_display_name_is_kept(db_session):
    pain = await _entity(db_session, "pain")
    db_session.add(EntityTerm(entity_id=pain, term="Pain", language="en", is_display_name=True))
    await db_session.flush()
    llm = FakeLLM({"pain": {"en": "Ache", "fr": "Douleur"}})

    assert await fill_missing_display_names(db_session, llm) == 1
    assert await _display(db_session, pain) == {"en": "Pain", "fr": "Douleur"}


@pytest.mark.asyncio
async def test_fully_named_entities_are_not_sent(db_session):
    pain = await _entity(db_session, "pain")
    db_session.add_all([
        EntityTerm(entity_id=pain, term="Pain", language="en", is_display_name=True),
        EntityTerm(entity_id=pain, term="Douleur", language="fr", is_display_name=True),
    ])
    await db_session.flush()
    llm = FakeLLM()

    assert await fill_missing_display_names(db_session, llm) == 0
    assert llm.prompts == []


@pytest.mark.asyncio
async def test_llm_failure_leaves_names_missing(db_session):
    entity = await _entity(db_session, "duloxetine")

    assert await fill_missing_display_names(db_session, FakeLLM(fail=True)) == 0
    assert await _display(db_session, entity) == {}


@pytest.fixture
def naming_llm(monkeypatch):
    llm = FakeLLM({"duloxetine": {"en": "Duloxetine", "fr": "Duloxétine"}, "pain": {"en": "Pain", "fr": "Douleur"}})
    service = "app.services.entity_display_name_service"
    monkeypatch.setattr(f"{service}.is_llm_available", lambda: True)
    monkeypatch.setattr(f"{service}.get_prefill_llm_provider", lambda: llm)
    return llm


async def _eligible_claim(db):
    source = Source(id=uuid4())
    db.add(source)
    await db.flush()
    db.add(SourceRevision(source_id=source.id, kind="study", title="Study", url="https://x", is_current=True))

    def staged(kind, data):
        return StagedExtraction(
            id=uuid4(), extraction_type=kind, status=ExtractionStatus.PENDING, source_id=source.id,
            extraction_data={"confidence": "high", "text_span": "Duloxetine reduced pain.", **data},
            validation_score=1.0, confidence_adjustment=1.0, validation_flags=[],
            auto_commit_eligible=True, llm_model="test-model",
        )

    relation = staged(ExtractionType.RELATION, {"relation_type": "treats", "roles": [
        {"entity_slug": "duloxetine", "role_type": "agent"}, {"entity_slug": "pain", "role_type": "target"}]})
    db.add_all([
        staged(ExtractionType.ENTITY, {"slug": "duloxetine", "summary": None, "category": "drug"}),
        staged(ExtractionType.ENTITY, {"slug": "pain", "summary": None, "category": "symptom"}),
        relation,
    ])
    await db.commit()
    return relation.id


async def _names(db, slug):
    entity_id = await db.scalar(select(EntityRevision.entity_id).where(EntityRevision.slug == slug))
    return await _display(db, entity_id)


@pytest.mark.asyncio
async def test_import_names_what_it_created_and_leaves_the_backlog(db_session, naming_llm):
    """Batch scripts call run_auto_commit directly: naming must not depend on the caller, nor
    start a paid catch-up of every older entity."""
    await _entity(db_session, "older-unnamed-concept")
    await _eligible_claim(db_session)

    result = await run_auto_commit(db_session, 0.9)

    assert result.auto_committed == 3 and result.unnamed_entities == []
    assert await _names(db_session, "duloxetine") == {"en": "Duloxetine", "fr": "Duloxétine"}
    assert await _names(db_session, "pain") == {"en": "Pain", "fr": "Douleur"}
    assert len(naming_llm.prompts) == 1 and "older-unnamed-concept" not in naming_llm.prompts[0]


@pytest.mark.asyncio
async def test_import_reports_the_entities_it_could_not_name(db_session, naming_llm):
    naming_llm.names = {"pain": {"en": "Pain"}}  # no French name, and nothing for duloxetine
    await _eligible_claim(db_session)
    assert (await run_auto_commit(db_session, 0.9)).unnamed_entities == ["duloxetine", "pain"]


@pytest.mark.asyncio
@pytest.mark.parametrize("available", [True, False])
async def test_import_is_kept_and_reported_when_the_model_is_down(db_session, naming_llm, monkeypatch, available):
    naming_llm.fail = True
    monkeypatch.setattr("app.services.entity_display_name_service.is_llm_available", lambda: available)
    await _eligible_claim(db_session)

    result = await run_auto_commit(db_session, 0.9)

    assert result.auto_committed == 3 and result.failed == 0
    assert result.unnamed_entities == ["duloxetine", "pain"]


@pytest.mark.asyncio
@pytest.mark.parametrize("batch", [True, False])
async def test_approval_by_a_reviewer_names_the_entities(db_session, naming_llm, test_user, batch):
    relation_id = await _eligible_claim(db_session)
    service = ExtractionReviewService(db_session)

    if batch:
        result = await service.batch_review([relation_id], "approve", test_user.id)
        assert result.succeeded == 1
    else:
        result = await service.approve_extraction(relation_id, test_user.id)
        assert result.success

    assert result.unnamed_entities == [] and len(naming_llm.prompts) == 1
    assert await _names(db_session, "duloxetine") == {"en": "Duloxetine", "fr": "Duloxétine"}
