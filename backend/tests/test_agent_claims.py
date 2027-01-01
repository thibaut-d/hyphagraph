"""The reduced readings given to assistants keep the site's own numbers."""
import asyncio

import pytest
import pytest_asyncio
from fixtures.graph import Graph
from pydantic import TypeAdapter

from app.schemas.agent import AgentClaim
from app.schemas.inference import ClaimInference, InferenceRead
from app.services.agent import claims as agent_claims
from app.services.agent.claims import (
    about_all,
    compact_claims,
    compact_rollups,
    is_disputed,
    ranked,
    smallest_reading,
)
from app.services.inference.response_cache import READINGS, reading_key
from app.services.inference_service import InferenceService


def claim(claim_id="c", **values):
    return ClaimInference(claim_id=claim_id, kind="treats", participants=[], **values)


@pytest_asyncio.fixture
async def graph(db_session):
    graph = Graph(db_session)
    for slug in ("duloxetine", "fibromyalgia", "placebo", "pain", "pregabalin"):
        await graph.entity(slug)
    for title, direction in (("A", "supports"), ("B", "supports"), ("C", "contradicts")):
        await graph.relation(
            await graph.source(title),
            [("agent", "duloxetine"), ("target", "fibromyalgia"), ("control_group", "placebo")], (direction,),
        )
    await graph.relation(
        await graph.source("D"),
        [("agent", "pregabalin"), ("target", "fibromyalgia"), ("control_group", "duloxetine")],
    )
    await graph.relation(await graph.source("E"), [("agent", "pregabalin"), ("target", "fibromyalgia")])
    return graph


def test_opposed_results_are_disputed_despite_zero_disagreement():
    assert is_disputed(claim(supporting_count=4, contradicting_count=1, disagreement=0.0))


@pytest.mark.parametrize("values", [
    {"contested": True}, {"disagreement": 0.01}, {"reviews_disagreeing": 1}, {"set_aside_disagreeing": 1},
])
def test_each_signal_is_enough(values):
    assert is_disputed(claim(supporting_count=2, **values))


def test_agreeing_results_are_not_disputed():
    assert not is_disputed(claim(supporting_count=4, neutral_count=1))


@pytest.mark.asyncio
async def test_numbers_equal_the_site_reading(graph):
    entity_id = graph.entities["fibromyalgia"]
    site = {c.claim_id: c for c in (await InferenceService(graph.db).infer_for_entity(entity_id)).claim_inferences}
    compact = await compact_claims(graph.db, entity_id)
    assert {c.claim_id for c in compact} == set(site)
    shared = set(AgentClaim.model_fields) - {"disputed", "others"}
    for c in compact:
        assert c.model_dump(include=shared) == site[c.claim_id].model_dump(include=shared)
        assert c.disputed == is_disputed(site[c.claim_id])


@pytest.mark.asyncio
async def test_pair_has_the_same_numbers_from_both_sides(graph):
    pair = {graph.entities["duloxetine"], graph.entities["fibromyalgia"]}
    sides = [about_all(await compact_claims(graph.db, entity_id), pair)[0] for entity_id in pair]
    assert sides[0] and sides[0] == sides[1]
    assert (sides[0][0].supporting_count, sides[0][0].contradicting_count) == (2, 1)


@pytest.mark.asyncio
async def test_claims_citing_a_concept_otherwise_are_apart(graph):
    pair = {graph.entities["duloxetine"], graph.entities["fibromyalgia"]}
    both, elsewhere = about_all(await compact_claims(graph.db, graph.entities["fibromyalgia"]), pair)
    assert all(pair <= {p.entity_id for p in c.participants} for c in both)
    assert [{p.entity_slug for p in c.participants} for c in elsewhere] == [{"pregabalin", "fibromyalgia"}]


@pytest.mark.asyncio
async def test_a_population_is_kept_as_another_role(graph):
    await graph.entity("adults", {"fr": "Adultes"})
    await graph.relation(
        await graph.source("F"), [("agent", "pregabalin"), ("target", "pain"), ("population", "adults")],
    )
    pair = {graph.entities["adults"], graph.entities["pain"]}
    both, elsewhere = about_all(await compact_claims(graph.db, graph.entities["adults"]), pair)
    assert both == []
    assert [(o.entity_slug, o.role_type, o.display_names) for c in elsewhere for o in c.others] == [
        ("adults", "population", {"fr": "Adultes"}),
    ]


@pytest.mark.asyncio
async def test_rollups_read_the_subtypes(graph):
    await graph.entity("juvenile-fibromyalgia")
    await graph.kind_of("juvenile-fibromyalgia", "fibromyalgia")
    await graph.relation(
        await graph.source("G"), [("agent", "duloxetine"), ("target", "juvenile-fibromyalgia")],
    )
    entity_id = graph.entities["fibromyalgia"]
    site = await InferenceService(graph.db).rollups_for_entity(entity_id)
    compact = await compact_rollups(graph.db, entity_id)
    assert site and [(c.claim_id, c.source_count) for c in compact] == [(c.claim_id, c.source_count) for c in site]

@pytest.mark.asyncio
async def test_smallest_reading(graph):
    ids = graph.entities
    assert await smallest_reading(graph.db, [ids["fibromyalgia"], ids["pregabalin"]]) == ids["pregabalin"]
    assert await smallest_reading(graph.db, [ids["fibromyalgia"], ids["pain"]]) == ids["pain"]


@pytest.mark.asyncio
async def test_concurrent_calls_compute_once(graph, monkeypatch):
    calls = []
    real = InferenceService.infer_for_entity

    async def counted(self, entity_id, scope_filter=None):
        calls.append(entity_id)
        await asyncio.sleep(0)
        return await real(self, entity_id, scope_filter)

    async def stamp(db):
        return 1

    monkeypatch.setattr(InferenceService, "infer_for_entity", counted)
    monkeypatch.setattr(agent_claims, "graph_stamp", stamp)
    READINGS.clear()
    try:
        entity_id = graph.entities["fibromyalgia"]
        first, second = await asyncio.gather(
            compact_claims(graph.db, entity_id), compact_claims(graph.db, entity_id),
        )
    finally:
        READINGS.clear()
    assert first == second and first
    assert calls == [entity_id]


def test_disputed_claims_come_first():
    def compact(claim_id, disputed, sources, results):
        return AgentClaim(
            claim_id=claim_id, kind="treats", participants=[], comparators=[], comparator_category="placebo",
            comparator_texts=[], qualifiers=[], others=[], score=0.5, confidence=0.5, disagreement=0, supporting_count=results,
            contradicting_count=0, neutral_count=0, source_count=sources, disputed=disputed,
            counted_studies=0, review_count=0, set_aside_agreeing=0, set_aside_disagreeing=0,
        )

    rows = [compact("d", False, 9, 9), compact("c", True, 1, 1), compact("b", False, 9, 12), compact("a", False, 9, 9)]
    assert [c.claim_id for c in ranked(rows)] == ["c", "b", "a", "d"]


@pytest.mark.asyncio
async def test_the_reading_already_computed_for_the_site_is_reused(graph, monkeypatch):
    entity_id = graph.entities["fibromyalgia"]
    expected = await compact_claims(graph.db, entity_id)
    reading = await InferenceService(graph.db).infer_for_entity(entity_id)

    async def stamp(db):
        return 7

    async def unexpected(*args, **kwargs):
        raise AssertionError("already computed")

    monkeypatch.setattr(agent_claims, "graph_stamp", stamp)
    READINGS.clear()
    READINGS.put(
        reading_key("inference", entity_id, None), 7, TypeAdapter(InferenceRead).dump_json(reading, by_alias=True),
    )
    monkeypatch.setattr(InferenceService, "infer_for_entity", unexpected)
    assert await compact_claims(graph.db, entity_id) == expected
    READINGS.clear()
