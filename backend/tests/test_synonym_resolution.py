"""Synonym resolution of new entities after an ingestion batch."""
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import select, update

from app.models.entity import Entity
from app.models.entity_merge_record import EntityMergeRecord
from app.schemas.entity import EntityWrite
from app.services.entity_service import EntityService
from app.services.extraction_review.materialization import resolve_entity_id
from app.services.synonym_resolution import EntityRow, candidates_for, keep_of, resolve_new_synonyms, stems


def _row(slug, uses=0, days=0):
    return EntityRow(
        id=uuid4(), slug=slug, name=slug.replace("-", " "), summary=None, uses=uses,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc) + timedelta(days=days), stems=stems(slug),
    )


def test_stems_join_grammatical_forms():
    assert stems("suicidality") == stems("suicidal")
    assert stems("autonomic-nervous-system-functioning") == stems("autonomic-nervous-system-function")
    assert "of" not in "".join(stems("quality-of-life"))


def test_candidates_rank_rare_shared_stems_first():
    pool = [_row(s) for s in ("pain", "low-back-pain", "neck-pain", "tear-film-disturbances", "tear-instability")]
    new = _row("tear-film-disruption")
    found = [c.slug for c in candidates_for(new, pool + [new])]
    assert found[0] == "tear-film-disturbances"
    assert "pain" not in found


def test_keep_most_used_then_oldest():
    old, new = _row("a", uses=3, days=0), _row("b", uses=1, days=5)
    assert keep_of(new, old) == (new, old)
    tie_old, tie_new = _row("c", days=0), _row("d", days=5)
    assert keep_of(tie_new, tie_old) == (tie_new, tie_old)


async def _age(db, *entities):
    """Mark entities as created before the batch (SQLite timestamps have one-second resolution)."""
    since = datetime.now(timezone.utc) - timedelta(minutes=1)
    await db.execute(
        update(Entity).where(Entity.id.in_([e.id for e in entities])).values(created_at=since - timedelta(days=1))
    )
    await db.commit()
    return since


class FakeLLM:
    def __init__(self, answer):
        self.answer = answer
        self.prompts = []

    async def generate_json(self, prompt, system_prompt=None, max_tokens=None):
        self.prompts.append(prompt)
        return self.answer(prompt)


@pytest.mark.asyncio
async def test_new_entity_merged_into_confirmed_synonym(db_session):
    service = EntityService(db_session)
    old = await service.create(EntityWrite(slug="tear-film-disturbances"))
    dry = await service.create(EntityWrite(slug="dry-eye-disease"))
    new = await service.create(EntityWrite(slug="tear-film-disruption"))
    other = await service.create(EntityWrite(slug="dry-eye-signs"))
    since = await _age(db_session, old, dry)

    def pick(prompt):  # N0 is dry-eye-signs (sorted), N1 tear-film-disruption
        return {"answers": {"N0": "none", "N1": "tear-film-disturbances"}}

    report = await resolve_new_synonyms(
        db_session, since, run_label="syn-t", propose_llm=FakeLLM(pick),
        verify_llm=FakeLLM(lambda p: {"answers": {"0": "same"}}),
    )
    assert report.checked == 2 and report.proposed == 1 and report.merged == 1
    assert report.as_dict()["merges"] == ["tear-film-disruption -> tear-film-disturbances"]
    assert (await db_session.get(Entity, new.id)).is_merged
    assert not (await db_session.get(Entity, other.id)).is_merged
    record = (await db_session.execute(select(EntityMergeRecord))).scalar_one()
    assert record.run_label == "syn-t" and record.target_entity_id == old.id
    assert await resolve_entity_id(db_session, "tear-film-disruption") == old.id


@pytest.mark.asyncio
async def test_rejected_by_verifier_or_dry_run_changes_nothing(db_session):
    service = EntityService(db_session)
    pain = await service.create(EntityWrite(slug="pain"))
    new = await service.create(EntityWrite(slug="physical-pain"))
    since = await _age(db_session, pain)
    propose = FakeLLM(lambda p: {"answers": {"N0": "pain"}})

    report = await resolve_new_synonyms(
        db_session, since, run_label="syn-t", propose_llm=propose,
        verify_llm=FakeLLM(lambda p: {"answers": {"0": "different"}}),
    )
    assert report.proposed == 1 and report.merged == 0
    report = await resolve_new_synonyms(
        db_session, since, run_label="syn-t", propose_llm=propose,
        verify_llm=FakeLLM(lambda p: {"answers": {"0": "same"}}), apply=False,
    )
    assert report.merged == 0 and report.as_dict()["merges"] == ["physical-pain -> pain"]
    assert not (await db_session.get(Entity, new.id)).is_merged


@pytest.mark.asyncio
async def test_unknown_pick_is_ignored(db_session):
    service = EntityService(db_session)
    pain = await service.create(EntityWrite(slug="pain"))
    await service.create(EntityWrite(slug="physical-pain"))
    since = await _age(db_session, pain)
    verify = FakeLLM(lambda p: {"answers": {"0": "same"}})
    report = await resolve_new_synonyms(
        db_session, since, run_label="syn-t",
        propose_llm=FakeLLM(lambda p: {"answers": {"N0": "made-up-slug"}}), verify_llm=verify,
    )
    assert report.proposed == 0 and report.merged == 0 and verify.prompts == []


@pytest.mark.asyncio
async def test_undone_pair_is_never_proposed_again_and_llm_error_skips_chunk(db_session):
    from app.llm.base import LLMError
    from app.services.entity_merge_service import EntityMergeService

    service = EntityService(db_session)
    old = await service.create(EntityWrite(slug="tear-film-disturbances"))
    new = await service.create(EntityWrite(slug="tear-film-disruption"))
    since = await _age(db_session, old)
    merges = EntityMergeService(db_session)
    await merges.merge_entities(new.id, old.id, run_label="syn-0")
    record = (await db_session.execute(select(EntityMergeRecord))).scalar_one()
    await merges.undo_merge(record.id)
    await db_session.commit()

    propose = FakeLLM(lambda p: {"answers": {"N0": "tear-film-disturbances"}})
    report = await resolve_new_synonyms(
        db_session, since, run_label="syn-1", propose_llm=propose,
        verify_llm=FakeLLM(lambda p: {"answers": {"0": "same"}}),
    )
    assert report.merged == 0 and "tear-film-disturbances" not in "".join(propose.prompts)

    def broken(prompt):
        raise LLMError("unparseable")

    other = await service.create(EntityWrite(slug="dry-eye-signs"))
    await service.create(EntityWrite(slug="dry-eye-symptom"))
    await db_session.commit()
    report = await resolve_new_synonyms(
        db_session, since, run_label="syn-2", propose_llm=FakeLLM(broken),
        verify_llm=FakeLLM(lambda p: {"answers": {}}), chunk=1,
    )
    assert report.llm_errors >= 2 and report.merged == 0
    assert not (await db_session.get(Entity, other.id)).is_merged
