"""Which concepts of the graph a question names, without a language model."""
from uuid import uuid4

import pytest
import pytest_asyncio

from app.models.entity import Entity
from app.models.entity_term import EntityTerm
from app.services.agent.concepts import nearby_terms, recognise
from fixtures.graph import Graph


@pytest_asyncio.fixture
async def graph(db_session):
    graph = Graph(db_session)
    await graph.entity("duloxetine", {"fr": "Duloxétine", "en": "Duloxetine"})
    await graph.entity("fibromyalgia", {"fr": "Fibromyalgie", "en": "Fibromyalgia"}, ["FMS"])
    await graph.entity("pain", {"fr": "Douleur", "en": "Pain"})
    await graph.entity("low-back-pain", {"fr": "Lombalgie", "en": "Low back pain"})
    await graph.entity("back-pain", {"en": "Back pain"}, ["lombalgie"])
    await graph.entity("exercise", {"fr": "Exercice", "en": "Exercise"})
    await graph.entity("ankylosing-spondylitis", {"en": "Ankylosing spondylitis"}, ["AS"])
    await graph.entity("opioids", {"fr": "Opioïde", "en": "Opioid"})
    await graph.entity("osteoarthritis", {"en": "Osteoarthritis"})
    return graph


def slugs(recognition):
    return [c.slug for c in recognition.concepts]


@pytest.mark.asyncio
async def test_two_concepts_in_a_french_question(graph):
    found = await recognise(graph.db, "La duloxétine est-elle efficace dans la fibromyalgie ?", "fr")
    assert slugs(found) == ["duloxetine", "fibromyalgia"]
    assert [c.name for c in found.concepts] == ["Duloxétine", "Fibromyalgie"]
    assert found.ignored == ["efficace"]


@pytest.mark.asyncio
async def test_missing_accents_give_the_same_concepts(graph):
    assert slugs(await recognise(graph.db, "duloxetine fibromyalgie", "fr")) == ["duloxetine", "fibromyalgia"]


@pytest.mark.asyncio
async def test_elision_and_punctuation_separate_words(graph):
    assert slugs(await recognise(graph.db, "Que sait-on de l’exercice, d'abord?", "fr")) == ["exercise"]


@pytest.mark.asyncio
async def test_longest_name_wins(graph):
    assert slugs(await recognise(graph.db, "exercise for low back pain", "en")) == ["exercise", "low-back-pain"]


@pytest.mark.asyncio
async def test_acronym_needs_capitals(graph):
    assert slugs(await recognise(graph.db, "Is exercise as effective?", "en")) == ["exercise"]
    assert slugs(await recognise(graph.db, "exercise in AS", "en")) == ["exercise", "ankylosing-spondylitis"]


@pytest.mark.asyncio
async def test_plural_finds_the_singular(graph):
    assert slugs(await recognise(graph.db, "Les opioïdes", "fr")) == ["opioids"]


@pytest.mark.asyncio
async def test_a_concept_named_twice_is_listed_once(graph):
    assert slugs(await recognise(graph.db, "pain, douleur et pain", "fr")) == ["pain"]


@pytest.mark.asyncio
async def test_shared_name_is_ambiguous(graph):
    found = await recognise(graph.db, "lombalgie", "fr")
    assert found.concepts == []
    assert found.ambiguous[0].matched == "lombalgie"
    assert sorted(c.slug for c in found.ambiguous[0].candidates) == ["back-pain", "low-back-pain"]


@pytest.mark.asyncio
async def test_unknown_word_is_reported(graph):
    found = await recognise(graph.db, "Quel traitement pour l'arthrose ?", "fr")
    assert slugs(found) == []
    assert found.ignored == ["traitement", "arthrose"]


@pytest.mark.asyncio
async def test_merged_entity_is_not_recognised(graph):
    entity = await graph.db.get(Entity, graph.entities["duloxetine"])
    entity.is_merged = True
    await graph.db.flush()
    assert slugs(await recognise(graph.db, "duloxetine", "en")) == []


@pytest.mark.asyncio
async def test_index_follows_a_new_term(graph):
    assert slugs(await recognise(graph.db, "arthrose", "fr")) == []
    graph.db.add(EntityTerm(
        id=uuid4(), entity_id=graph.entities["osteoarthritis"], term="Arthrose", language="fr", is_display_name=True,
    ))
    await graph.db.flush()
    assert slugs(await recognise(graph.db, "arthrose", "fr")) == ["osteoarthritis"]


@pytest.mark.asyncio
async def test_nearby_terms_suggest_a_misspelling(graph):
    assert [c.slug for c in await nearby_terms(graph.db, ["fibromialgie"], "fr")] == ["fibromyalgia"]
    assert await nearby_terms(graph.db, ["portugal"], "fr") == []


@pytest.mark.asyncio
async def test_an_exact_concept_can_be_asked_for(graph):
    found = await recognise(graph.db, "concept:low-back-pain duloxetine concept:unknown-thing", "fr")
    assert slugs(found) == ["low-back-pain", "duloxetine"]
    assert found.ambiguous == []
    assert found.ignored == ["concept:unknown-thing"]
