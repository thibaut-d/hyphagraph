"""A prior public reading can narrow DB work, never the evidence behind the explanation."""

import json
import time
from hashlib import sha256
from types import SimpleNamespace
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from pydantic_core import to_json
from sqlalchemy import event, select

from app.api import explain, inferences
from app.database import get_db
from app.main import app
from app.models.relation import Relation
from app.models.source_revision import SourceRevision
from app.repositories.relation_repo import RelationRepository
from app.schemas.entity import EntityWrite
from app.schemas.inference import GraphEvidenceRead, InferenceRead, TopicGraphRead
from app.schemas.relation import RelationWrite, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services import inference_service
from app.services.entity_service import EntityService
from app.services.inference import graph_projection, response_cache
from app.services.inference.graph_projection import graph_evidence, graph_overview
from app.services.inference.read_models import relation_reads
from app.services.inference.response_cache import ReadingCache, reading_key
from app.services.relation_service import RelationService
from app.services.source_service import SourceService
from app.utils.errors import AppException


@pytest.fixture
async def graph(db_session, monkeypatch, request):
    with_reviews = getattr(request, "param", "pooled") == "pooled"
    entities = EntityService(db_session)
    agent, target, other = [
        await entities.create(EntityWrite(slug=slug)) for slug in ("agent", "target", "other")
    ]
    relations = RelationService(db_session)
    rows = []
    for i, (direction, population) in enumerate(
        [("supports", "a"), ("contradicts", "b"), ("neutral", "b"), ("supports", "a")]
    ):
        source = await SourceService(db_session).create(
            SourceWrite(
                kind="study",
                title=f"Source {i}",
                url=f"https://example.org/study/{i}",
                year=2020 + i,
                trust_level=0.8,
                source_metadata={
                    "study_design": "meta_analysis" if with_reviews and i < 2 else "trial"
                },
            )
        )
        value = RelationWrite(
            source_id=source.id,
            kind="treats",
            confidence=0.9,
            direction=direction,
            scope={"population": population},
            roles=[
                RoleRevisionWrite(role_type="agent", entity_id=agent.id),
                RoleRevisionWrite(role_type="target", entity_id=(other if i == 3 else target).id),
            ],
        )
        rows.append((await relations.create(value), value))
    await db_session.commit()
    cache = ReadingCache()
    graph_state = {"stamp": 12}

    async def stamp(db):
        return graph_state["stamp"]

    async def session():
        db_session.expunge_all()
        yield db_session

    loaded = []
    read = inference_service.relation_reads

    async def trace(db, relations):
        loaded.append([r.id for r in relations])
        return await read(db, relations)

    monkeypatch.setattr(inference_service, "relation_reads", trace)
    for module in (inferences, explain):
        monkeypatch.setattr(module, "graph_stamp", stamp)
        monkeypatch.setattr(module, "READINGS", cache)
    monkeypatch.setitem(app.dependency_overrides, get_db, session)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        result = await client.get(f"/api/inferences/entity/{agent.id}")
        assert result.status_code == 200
        reading = InferenceRead.model_validate_json(result.content)
        loaded.clear()
        yield client, reading, cache, graph_state, rows, loaded


def test_graph_preserves_anchor_ambiguity_and_passage_warnings():
    row = {"id": "r", "source_id": "doc", "roles": [], "direction": "neutral",
           "scope": {"comparator": "usual care", "population": "adults"},
           "passage": {"assessment": "conflict"}, "transcription_ref": {"article": {"block": "T"}}}
    candidate = {**row, "id": "other", "transcription_ref": {"article_candidate": {"block": "P"}}}
    original = {"entity_id": "subject", "claim_inferences": [], "relations_by_kind": {
        "one": [row, candidate], "two": [{**row, "transcription_ref": None}],
    }}
    projected = json.loads(graph_overview(json.dumps(original).encode()))
    assert projected["study_rows"] == [candidate]
    edge = projected["relations_by_kind"]["one"][0]
    assert edge["scope"] == {"comparator": "usual care"}
    assert edge["direction"] == "neutral"
    assert edge["passage"] == row["passage"]
    assert "transcription_ref" not in edge


def test_graph_keeps_direct_passages_only_for_unique_relations():
    passage = {
        "source_revision_id": "current-source",
        "relation_revision_id": "reading-revision",
        "excerpt": "Study outcome",
        "document_sha256": "a" * 64,
    }
    row = {
        "id": "unique",
        "source_id": "doc",
        "roles": [{"entity_id": "subject", "role_type": "target",
                   "relation_revision_id": "reading-revision"}],
        "passage": passage,
        "transcription_ref": None,
    }
    reading = {
        "entity_id": "subject",
        "claim_inferences": [],
        "relations_by_kind": {
            "one": [row, {**row, "id": "duplicate"}],
            "two": [{**row, "id": "duplicate", "passage": None},
                    {**row, "id": "missing", "passage": None}],
        },
    }
    body = to_json(reading)
    projected = json.loads(graph_overview(body))
    assert projected["study_rows"] == [row]
    assert projected["snapshot"] == sha256(body).hexdigest()


def test_evidence_ranges_preserve_order_shared_rows_and_revision_identity():
    first = {"id": "a", "source_id": "doc", "roles": [],
             "passage": {"excerpt": 'Évaluation },{ "μ"', "revision": "old"}}
    last = {**first, "id": "z"}
    reading = {
        "entity_id": "topic",
        "claim_inferences": [
            {"claim_id": "left", "relation_ids": ["z", "a"]},
            {"claim_id": "right", "relation_ids": ["a"]},
            {"claim_id": "missing", "relation_ids": ["unknown"]},
            {"claim_id": "duplicate", "relation_ids": ["z"]},
            {"claim_id": "duplicate", "relation_ids": ["a"]},
            {"claim_id": "ambiguous", "relation_ids": ["dup"]},
        ],
        "relations_by_kind": {"one": [first, {**first, "id": "dup"}],
                              "two": [last, {**last, "id": "dup"}]},
    }
    body = to_json(reading)
    snapshot = sha256(body).hexdigest()
    indices = []
    graph_overview(body, store_index=indices.append)
    index, = indices
    for keys in (["right", "left"], ["right", "right"]):
        detail = graph_evidence(body, snapshot, keys, index=index)
        assert detail == graph_evidence(body, snapshot, keys)
        assert json.loads(detail)["rows"] == ([first, last] if "left" in keys else [first])
    for key, status in (("missing", 409), ("duplicate", 404), ("ambiguous", 409)):
        for ranges in (None, index):
            with pytest.raises(AppException) as exc:
                graph_evidence(body, snapshot, [key], index=ranges)
            assert exc.value.status_code == status

    changed = body.replace(b'"old"', b'"new revision"')
    with pytest.raises(AppException) as exc:
        graph_evidence(changed, snapshot, ["right"], index=index)
    assert exc.value.status_code == 409
    updated = sha256(changed).hexdigest()
    assert graph_evidence(changed, updated, ["right"], index=index) == graph_evidence(
        changed, updated, ["right"]
    )
    # Noncanonical documents still resolve through the complete reading.
    formatted = json.dumps(reading, indent=2).encode()
    graph_overview(formatted, store_index=indices.append)
    assert indices == [index]


async def test_evidence_uses_cached_ranges_only_for_matching_reading(graph, monkeypatch):
    client, reading, cache, state, _, _ = graph
    url = f"/api/inferences/entity/{reading.entity_id}/graph"
    snapshot = (await client.get(url)).json()["snapshot"]
    params = {"claim": [c.claim_id for c in reading.claim_inferences], "snapshot": snapshot}
    key = reading_key("graph_ranges", reading.entity_id, None)
    index = cache.get(key, state["stamp"])
    full = cache.get(reading_key("inference", reading.entity_id, None), state["stamp"])
    assert index and full
    assert cache.get(reading_key("graph_ranges", reading.entity_id, {"population": "a"}),
                     state["stamp"]) is None
    decoded = []
    decode = graph_projection.from_json

    def trace(data):
        decoded.append(data)
        return decode(data)

    monkeypatch.setattr(graph_projection, "from_json", trace)
    result = await client.get(url + "/evidence", params=params)
    assert result.status_code == 200 and index in decoded and full not in decoded
    # Invalidate just the index. The endpoint must still work without it.
    assert cache.get(key, state["stamp"] + 1) is None
    assert (await client.get(url + "/evidence", params=params)).content == result.content
    assert full in decoded


async def test_progressive_graph_and_bounded_evidence(graph):
    client, reading, cache, state, _, loaded = graph
    url = f"/api/inferences/entity/{reading.entity_id}/graph"
    response = await client.get(url)
    assert response.status_code == 200
    view = TopicGraphRead.model_validate_json(response.content)
    assert view.claim_inferences == reading.claim_inferences
    assert (await client.get(url)).content == response.content
    assert len(response.content) < len((await client.get(url.removesuffix("/graph"))).content)
    assert not loaded
    for kind, rows in reading.relations_by_kind.items():
        for edge, row in zip(view.relations_by_kind[kind], rows, strict=True):
            assert (edge.id, edge.source_id) == (row.id, row.source_id)
            assert [(r.entity_id, r.role_type) for r in edge.roles] == [
                (r.entity_id, r.role_type) for r in row.roles
            ]
    claims = [c.claim_id for c in reading.claim_inferences]
    assert len(claims) == 2

    async def evidence(keys, snapshot=view.snapshot):
        return await client.get(url + "/evidence", params={"claim": keys, "snapshot": snapshot})

    for count in (1, 2):
        result = await evidence(claims[:count])
        assert result.status_code == 200
        details = GraphEvidenceRead.model_validate_json(result.content)
        assert details.snapshot == view.snapshot
        ids = {rid for c in reading.claim_inferences[:count] for rid in c.relation_ids}
        assert details.rows == [r for group in reading.relations_by_kind.values()
                                for r in group if r.id in ids]
    assert (await evidence(["missing"])).status_code == 404
    assert (await evidence(claims + ["extra"])).status_code == 422
    assert (await evidence(claims, "0" * 64)).status_code == 409
    assert not loaded
    key = reading_key("graph", reading.entity_id, None)
    assert cache.get(key, state["stamp"]) == response.content
    state["stamp"] += 1
    refreshed = await client.get(url)
    assert refreshed.status_code == 200
    assert cache.get(key, state["stamp"]) == refreshed.content


def path(reading, count=3):
    claim = next(c for c in reading.claim_inferences if len(c.relation_ids) == count)
    return f"/api/explain/claim/{reading.entity_id}/{claim.claim_id}"


@pytest.mark.parametrize("graph", ["pooled", "trials"], indirect=True)
async def test_two_direct_explanations_keep_every_review_and_contradiction(graph, request):
    client, reading, _, state, _, loaded = graph
    results = []
    for count in (3, 1):
        response = await client.get(path(reading, count))
        assert response.status_code == 200
        assert [str(i) for i in loaded[-1]] == response.json()["claim"]["relation_ids"]
        results.append(response)
    assert [len(batch) for batch in loaded] == [3, 1]
    primary = results[0].json()
    assert primary["claim"]["contradicting_count"] == 1
    assert len(primary["source_chain"]) == 3
    assert {s["relation_direction"] for s in primary["source_chain"]} == {
        "supports",
        "neutral",
        "contradicts",
    }
    if request.node.callspec.params["graph"] == "pooled":
        assert primary["claim"]["review_count"] == 2
        assert primary["claim"]["contested"]
    else:
        assert primary["contradictions"]["contradicting_sources"]
    state["stamp"] = None
    for count, indexed in zip((3, 1), results, strict=True):
        assert (await client.get(path(reading, count))).content == indexed.content
        assert len(loaded[-1]) == 4


async def test_scope_and_graph_stamp_do_not_reuse_an_unfiltered_index(graph):
    client, reading, cache, state, _, loaded = graph
    query = {"scope": json.dumps({"population": "b"})}
    response = await client.get(path(reading), params=query)
    assert response.status_code == 200 and len(loaded[-1]) == 2
    assert len(response.json()["source_chain"]) == 2
    query = {"scope": json.dumps({"population": "missing"})}
    assert (await client.get(path(reading), params=query)).status_code == 404
    state["stamp"] += 1
    assert (await client.get(path(reading))).status_code == 200
    assert len(loaded[-1]) == 4
    assert cache.direct_claim(reading.entity_id, path(reading).split("/")[-1], 12) is None


@pytest.mark.parametrize("event", ["add", "revise", "reject"])
async def test_membership_is_checked_even_before_graph_counters_advance(graph, db_session, event):
    client, reading, _, state, rows, _ = graph
    row, value = rows[3]
    if event == "add":
        await RelationService(db_session).create(
            value.model_copy(update={"roles": rows[0][1].roles, "direction": "contradicts"})
        )
    elif event == "revise":
        await RelationService(db_session).update(
            row.id,
            value.model_copy(update={"roles": rows[0][1].roles, "direction": "contradicts"}),
        )
    else:
        old = await db_session.get(Relation, rows[1][0].id)
        old.is_rejected = True
    await db_session.commit()
    fresh = await client.get(path(reading))
    assert fresh.status_code == 200
    assert fresh.json()["claim"]["contradicting_count"] == (0 if event == "reject" else 2)
    state["stamp"] = None
    assert fresh.content == (await client.get(path(reading))).content


async def test_index_follows_cache_limits_and_never_uses_another_entity_or_rollup(
    graph, monkeypatch
):
    _, reading, cache, _, _, _ = graph
    entity = reading.entity_id
    claim = reading.claim_inferences[0].claim_id
    assert cache.direct_claim(entity, claim, 12)
    assert cache.direct_claim(uuid4(), claim, 12) is None
    assert cache.direct_claim(entity, "unknown", 12) is None
    assert cache.direct_claim(entity, claim, None) is None
    clock = SimpleNamespace(monotonic=lambda: time.monotonic() + 13 * 3600)
    monkeypatch.setattr(response_cache, "time", clock)
    assert cache.direct_claim(entity, claim, 12) is None
    cache = ReadingCache(max_bytes=8)
    key = reading_key("inference", entity, None)
    cache.put(key, 1, b"body", reading=reading)
    assert cache.get(key, 1) == b"body"
    assert cache.direct_claim(entity, claim, 1) is None
    cache = ReadingCache()
    for key in [reading_key("inference", entity, {"a": 2}), reading_key("rollups", entity, None)]:
        cache.put(key, 1, b"body", reading=reading)
    assert cache.direct_claim(entity, claim, 1) is None


async def test_error_on_selected_relations_is_not_replaced_or_cached(graph, monkeypatch):
    client, reading, _, _, _, loaded = graph

    async def unavailable(db, rows):
        raise RuntimeError("Failure during source lookup")

    with monkeypatch.context() as patch:
        patch.setattr(inference_service, "relation_reads", unavailable)
        response = await client.get(path(reading))
        assert response.status_code == 500
    assert (await client.get(path(reading))).status_code == 200
    assert len(loaded[-1]) == 3


async def test_comparator_rename_can_move_a_contradiction_between_groups(graph, db_session):
    client, reading, cache, state, rows, _ = graph
    entities = EntityService(db_session)
    placebo = await entities.create(EntityWrite(slug="placebo"))
    active = await entities.create(EntityWrite(slug="treatment-b"))
    for (row, value), comparator in zip(rows[:2], [active, placebo], strict=True):
        control = RoleRevisionWrite(role_type="control_group", entity_id=comparator.id)
        await RelationService(db_session).update(
            row.id, value.model_copy(update={"roles": [*value.roles, control]})
        )
    await db_session.commit()
    cache.clear()
    response = await client.get(f"/api/inferences/entity/{reading.entity_id}")
    direct = next(
        c for c in response.json()["claim_inferences"] if c["comparator_category"] == "active"
    )
    assert len(direct["relation_ids"]) == 1
    await entities.update(placebo.id, EntityWrite(slug="treatment-c"))
    await db_session.commit()
    url = f"/api/explain/claim/{reading.entity_id}/{direct['claim_id']}"
    updated = await client.get(url)
    assert updated.json()["claim"]["contradicting_count"] == 1
    assert len(updated.json()["source_chain"]) == 2
    state["stamp"] = None
    assert updated.content == (await client.get(url)).content


async def test_current_projection_is_identical_to_full_history_without_truncating_it(
    graph, db_session
):
    _, reading, _, _, rows, _ = graph
    before, value = rows[0]
    changed = value.model_copy(
        update={
            "direction": "neutral",
            "confidence": 0.51,
            "notes": {"fr": "Deuxième révision"},
            "scope": {"population": "updated"},
            "evidence_context": {"statement_kind": "background"},
        }
    )
    latest = await RelationService(db_session).update(before.id, changed)
    db_session.expunge_all()
    repo = RelationRepository(db_session)
    current = await repo.list_by_entity(reading.entity_id)
    [projected] = [row for row in current if row.id == before.id]
    assert len(projected.revisions) == 1
    assert projected.revisions[0].id == latest.roles[0].relation_revision_id
    assert projected.revisions[0].id != before.roles[0].relation_revision_id
    full = await repo.get_by_id(before.id)
    assert len(full.revisions) == 2
    [actual] = await relation_reads(db_session, [projected])
    [expected] = await relation_reads(db_session, [full])
    assert actual.model_dump_json() == expected.model_dump_json()
    assert actual.updated_at == latest.updated_at and actual.created_at == before.created_at
    assert actual.notes == changed.notes and actual.scope == changed.scope


async def test_source_chain_uses_one_bibliography_query_and_no_full_documents(graph, db_session):
    client, reading, _, _, _, _ = graph
    queries = []

    def trace(conn, cursor, statement, params, context, many):
        if "FROM sources JOIN source_revisions" in statement:
            queries.append(statement)

    engine = db_session.bind.sync_engine
    event.listen(engine, "before_cursor_execute", trace)
    try:
        response = await client.get(path(reading))
    finally:
        event.remove(engine, "before_cursor_execute", trace)
    assert response.status_code == 200
    assert len(queries) == 1 and "document_text" not in queries[0]
    assert len(response.json()["source_chain"]) == 3


async def test_missing_source_still_fails_the_whole_explanation_and_is_not_cached(
    graph, db_session
):
    client, reading, _, _, rows, _ = graph
    source_id = rows[1][0].source_id
    source = await db_session.scalar(
        select(SourceRevision).where(SourceRevision.source_id == source_id)
    )
    source.status = "draft"
    await db_session.commit()
    missing = await client.get(path(reading))
    assert missing.status_code == 404
    assert str(source_id) in missing.text and "source_chain" not in missing.text
    source.status = "confirmed"
    db_session.add(source)
    await db_session.commit()
    response = await client.get(path(reading))
    assert response.status_code == 200
    assert len(response.json()["source_chain"]) == 3
