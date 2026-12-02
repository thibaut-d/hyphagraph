"""Entities created by extraction get a display name per interface language."""
from uuid import uuid4

import pytest
from sqlalchemy import select

from app.llm.base import LLMError
from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.services.entity_display_name_service import fill_missing_display_names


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
