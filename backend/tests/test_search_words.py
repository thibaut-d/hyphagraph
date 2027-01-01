"""Word-by-word search, recorded alternative names and request filters."""

import json
from uuid import uuid4

import httpx
import pytest
from fastapi import FastAPI

from app.api.search import router
from app.api.service_dependencies import get_search_service
from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.schemas.filters import SourceFilters
from app.schemas.search import SearchFilters, SearchSuggestionRequest
from app.services.export_service import ExportService
from app.services.search_service import SearchService
from app.services.source_service import SourceService


async def entity(db, slug, *names, status="confirmed"):
    """names: a term, or a (term, kind[, language]) tuple."""
    item = Entity(id=uuid4())
    db.add(item)
    await db.flush()
    db.add(EntityRevision(entity_id=item.id, slug=slug, is_current=True, status=status))
    for name in names:
        term, kind, language = (*name, None)[:3] if isinstance(name, tuple) else (name, "alias", None)
        db.add(EntityTerm(entity_id=item.id, term=term, term_kind=kind, language=language))
    await db.flush()
    return item


async def source(db, title, authors=None, year=None):
    item = Source(id=uuid4())
    db.add(item)
    await db.flush()
    db.add(
        SourceRevision(
            source_id=item.id, title=title, authors=authors, year=year, kind="study",
            url="https://example.org", is_current=True, status="confirmed",
        )
    )
    await db.flush()
    return item


async def relation(db, origin, notes):
    item = Relation(id=uuid4(), source_id=origin.id)
    db.add(item)
    await db.flush()
    db.add(
        RelationRevision(
            relation_id=item.id, kind="treats", direction="supports", confidence=0.5,
            notes={"en": notes}, is_current=True, status="confirmed",
        )
    )
    await db.flush()


async def titles(db, query, kind, **options):
    found = await SearchService(db).search(SearchFilters(query=query, types=[kind], **options))
    return [r.title for r in found[0]]


@pytest.fixture
async def corpus(db_session):
    db = db_session
    await entity(db, "endometriosis", "Endométriose")
    await entity(db, "fibromyalgia", "Fibromyalgie", ("FM", "abbreviation"))
    await entity(db, "neuropathic-pain", "Douleur neuropathique")
    await entity(db, "irritable-bowel-syndrome", ("SII", "abbreviation"))
    await entity(db, "tarsiis-extract")
    await entity(db, "sore-heart", "Mal au cœur")
    first = await source(db, "Aerobic exercise in fibromyalgia: a trial", ["Müller A"])
    await source(db, "Fibromyalgia exercise programmes")
    await source(db, "Sleep after surgery")
    await relation(db, first, "Exercise reduced pain in fibromyalgia")
    return db


@pytest.mark.parametrize("query", ["endometriose", "endométriose", "ENDOMÉTRIOSE", "Endome\u0301triose"])
async def test_accents_and_case_do_not_matter(corpus, query):
    assert await titles(corpus, query, "entity") == ["endometriosis"]


@pytest.mark.parametrize("query", ["neuropathic pain", "pain neuropathic", "neuropathic-pain", "neuropathique douleur"])
async def test_words_match_in_any_order(corpus, query):
    assert await titles(corpus, query, "entity") == ["neuropathic-pain"]


async def test_every_word_is_required(corpus):
    assert await titles(corpus, "fibromyalgia surgery", "source") == []


async def test_full_phrase_ranks_before_scattered_words(corpus):
    assert await titles(corpus, "fibromyalgia exercise", "source") == [
        "Fibromyalgia exercise programmes",
        "Aerobic exercise in fibromyalgia: a trial",
    ]


async def test_words_may_come_from_different_fields(corpus):
    assert await titles(corpus, "muller fibromyalgia", "source") == [
        "Aerobic exercise in fibromyalgia: a trial"
    ]


async def test_short_word_starts_a_word(corpus):
    assert await titles(corpus, "sii", "entity") == ["irritable-bowel-syndrome"]


@pytest.mark.parametrize("query", ["cœur", "coeur"])
async def test_ligature(corpus, query):
    assert await titles(corpus, query, "entity") == ["sore-heart"]


@pytest.mark.parametrize("query", ["%", "--", "_"])
async def test_query_without_words_finds_nothing(corpus, query):
    assert (await SearchService(corpus).search(SearchFilters(query=query)))[1] == 0


async def test_recorded_names_reach_sources_and_relations(corpus):
    assert len(await titles(corpus, "fibromyalgie", "source")) == 2
    assert await titles(corpus, "exercise fibromyalgie", "relation") == ["treats"]
    equivalents = await SearchService(corpus).find_equivalents("exercise fibromyalgie")
    assert [(e.term, e.names) for e in equivalents] == [("fibromyalgie", ["fibromyalgia"])]


async def test_only_interface_languages_extend_without_redundant_variants(corpus):
    await entity(
        corpus, "exercise",
        *((term, "alias", language) for term, language in [
            ("Exercise", "en"), ("Exercice", "fr"), ("Ejercicio", "es"), ("Bewegung", "de"),
            ("運動療法", "ja"), ("Exercice physique", "fr"), ("Activité physique", "fr"),
            ("exercise therapy", "en"),
        ]),
    )
    equivalents = await SearchService(corpus).find_equivalents("exercise")
    # "Exercice physique" is already found by "Exercice".
    assert [(e.term, e.names) for e in equivalents] == [("exercise", ["Activité physique", "Exercice"])]


async def test_query_in_another_language_still_reaches_interface_names(corpus):
    await entity(corpus, "sleep", ("Sueño", "alias", "es"), ("Sommeil", "alias", "fr"))
    equivalents = await SearchService(corpus).find_equivalents("sueno")
    assert [e.names for e in equivalents] == [["sleep", "Sommeil"]]


async def test_slug_kept_by_a_merge_reads_as_a_name(corpus):
    await entity(
        corpus, "alopecia",
        ("Perte de cheveux", "alias", "fr"), ("hair-loss", "alias", "en"),
        ("balding-scalp", "alias", "en"), ("Balding scalp", "alias", "en"),
    )
    equivalents = await SearchService(corpus).find_equivalents("perte de cheveux")
    assert [e.names for e in equivalents] == [["alopecia", "Balding scalp", "hair loss"]]
    await source(corpus, "Hair loss under treatment")
    assert await titles(corpus, "perte de cheveux", "source") == ["Hair loss under treatment"]


async def test_abbreviations_are_not_extended(corpus):
    assert await SearchService(corpus).find_equivalents("FM") == []
    assert await titles(corpus, "FM", "source") == []


async def test_name_shared_by_two_concepts_is_not_extended(corpus):
    await entity(corpus, "fibromyalgia-subtype", "Fibromyalgie")
    assert await SearchService(corpus).find_equivalents("fibromyalgie") == []


async def test_unconfirmed_concept_does_not_extend(corpus):
    await entity(corpus, "sleep", "Sommeil", status="draft")
    assert await titles(corpus, "sommeil", "source") == []


async def test_pages_do_not_repeat_a_concept(db_session):
    for i in range(3):
        await entity(db_session, f"drug-{i}", f"Alpha {i}", f"alpha{i} acid", f"Alpha beta {i}")
    pages = [(await titles(db_session, "alpha", "entity", limit=1, offset=i)) for i in range(4)]
    assert sorted(sum(pages, [])) == ["drug-0", "drug-1", "drug-2"]


async def test_suggestions_follow_the_same_rules(corpus):
    async def labels(query):
        request = SearchSuggestionRequest(query=query, types=["entity"])
        return [s.label for s in await SearchService(corpus).get_suggestions(request)]

    assert await labels("endometriose") == ["Endométriose"]
    assert await labels("pain neuro") == ["neuropathic-pain"]
    assert await labels("europathic") == []


async def test_filters_are_read_from_the_address(corpus):
    app = FastAPI()
    app.include_router(router, prefix="/api")
    app.dependency_overrides[get_search_service] = lambda: SearchService(corpus)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        only = await client.post("/api/search/?query=fibromyalgie&types=entity")
        several = await client.post("/api/search/?query=fibromyalgie&types=entity&types=source")
        kind = await client.post("/api/search/?query=fibromyalgie&types=source&source_kind=book")
        bad = await client.post("/api/search/?query=fibromyalgie&types=unknown")
        typed = await client.post("/api/search/suggestions?query=fibro&types=source")
    assert {r["type"] for r in only.json()["results"]} == {"entity"}
    assert {r["type"] for r in several.json()["results"]} == {"entity", "source"}
    assert several.json()["equivalents"] == [{"term": "fibromyalgie", "names": ["fibromyalgia"]}]
    assert kind.json()["total"] == 0
    assert bad.status_code == 422
    assert {s["type"] for s in typed.json()["suggestions"]} == {"source"}


async def listed(db, query, **options):
    found, total = await SourceService(db).list_all(SourceFilters(search=query, **options))
    assert total == len(found)
    return [item.title for item in found]


@pytest.mark.parametrize("query", ["exercise fibromyalgia trial", "trial FIBROMYALGIA", "fibromyalgie trial", "muller trial"])
async def test_source_list_finds_separate_words(corpus, query):
    assert await listed(corpus, query) == ["Aerobic exercise in fibromyalgia: a trial"]


async def test_source_list_requires_every_word(corpus):
    assert await listed(corpus, "fibromyalgia surgery") == []
    assert await listed(corpus, "%") == []


async def test_source_list_puts_the_closest_title_first(corpus):
    assert await listed(corpus, "fibromyalgia exercise", sort="relevance") == [
        "Fibromyalgia exercise programmes",
        "Aerobic exercise in fibromyalgia: a trial",
    ]


async def test_author_and_year_find_a_study(corpus):
    await source(corpus, "Aquatic training", ["Julia Bidonde"], year=2014)
    await source(corpus, "Resistance training", ["Julia Bidonde"], year=2019)
    assert await listed(corpus, "bidonde 2014") == ["Aquatic training"]
    assert await titles(corpus, "bidonde 2014", "source") == ["Aquatic training"]


async def test_export_keeps_the_listed_sources(corpus):
    exported = json.loads(await ExportService(corpus).export_sources(search="fibromyalgie trial"))
    assert [item["title"] for item in exported["sources"]] == await listed(corpus, "fibromyalgie trial")
    assert len(exported["sources"]) == 1
