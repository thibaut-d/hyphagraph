"""Roll-up claims: an entity read with its subtypes and subgroups, summed with a breakdown."""
from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.schemas.entity import EntityWrite
from app.schemas.relation import RelationRead, RelationWrite, RoleRevisionRead, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services.entity_decomposition_service import EntityDecompositionService
from app.services.entity_service import EntityService
from app.services.entity_subsumption_service import EntitySubsumptionService
from app.services.inference.rollup import build_rollup_claims
from app.services.inference_service import InferenceService
from app.services.relation_service import RelationService
from app.services.source_service import SourceService

DULOX, PAIN, CHRONIC, NEURO, FM = (uuid4() for _ in range(5))
SLUGS = {DULOX: "duloxetine", PAIN: "pain", CHRONIC: "chronic-pain", NEURO: "neuropathic-pain", FM: "fibromyalgia"}


NOW = datetime.now(timezone.utc)


def treats(target, *, scope=None, direction="supports", source=None):
    relation_id = uuid4()
    return RelationRead(
        id=relation_id, created_at=NOW, updated_at=NOW, source_id=source or uuid4(),
        kind="treats", direction=direction, confidence=0.8, scope=scope,
        evidence_context={"statement_kind": "finding"},
        roles=[
            RoleRevisionRead(id=uuid4(), relation_revision_id=relation_id, entity_id=entity_id,
                             role_type=role_type, entity_slug=SLUGS[entity_id])
            for role_type, entity_id in (("agent", DULOX), ("target", target))
        ],
    )


def rollups(relations, descendants=frozenset({CHRONIC, NEURO})):
    return build_rollup_claims(relations, PAIN, set(descendants), {}, SLUGS)


def test_subtypes_add_up_with_a_breakdown():
    claims = rollups([treats(PAIN), treats(CHRONIC), treats(NEURO, direction="contradicts")])
    assert len(claims) == 1
    claim = claims[0]
    assert {(p.role_type, p.entity_id) for p in claim.participants} == {("agent", DULOX), ("target", PAIN)}
    assert claim.finding_count == 3 and claim.contradicting_count == 1
    parts = {(b.component, b.entity_slug): b for b in claim.breakdown}
    assert set(parts) == {("direct", "pain"), ("subtype", "chronic-pain"), ("subtype", "neuropathic-pain")}
    assert parts[("subtype", "neuropathic-pain")].contradicting_count == 1  # stays visible
    assert claim.breakdown[0].component == "direct"


def test_subgroups_add_up_and_their_qualifiers_are_dropped():
    claims = rollups([treats(PAIN), treats(PAIN, scope={"subgroup.target.location": "abdominal"})], descendants=())
    assert len(claims) == 1
    assert claims[0].qualifiers == []
    sub = next(b for b in claims[0].breakdown if b.component == "subgroup")
    assert [(q.key, q.value) for q in sub.qualifiers] == [("location", "abdominal")]


def test_no_rollup_without_something_to_add():
    assert rollups([treats(PAIN), treats(PAIN)]) == []  # direct only
    assert rollups([treats(PAIN, scope={"subgroup.target.location": "abdominal"})], descendants=()) == []
    assert len(rollups([treats(CHRONIC)])) == 1  # a subtype alone is new for the parent


def test_rollup_id_differs_from_the_direct_claim():
    from app.services.inference.claims import group_claims

    direct = group_claims([treats(PAIN)], {})[0].claim_id
    assert rollups([treats(PAIN), treats(CHRONIC)])[0].claim_id != direct


def test_other_qualifiers_still_separate_rollups():
    topical = treats(PAIN, scope={"subgroup.agent.route": "topical"})
    claims = rollups([treats(PAIN), treats(CHRONIC), topical])
    assert len(claims) == 1  # the topical finding alone is not a roll-up


@pytest.mark.asyncio
async def test_service_reads_rollups_and_explains_them(db_session):
    entities = EntityService(db_session)
    e = {s: await entities.create(EntityWrite(slug=s)) for s in ("duloxetine", "pain", "chronic-pain", "abdominal-pain")}
    src = await SourceService(db_session).create(SourceWrite(kind="study", title="T", url="https://example.com/t"))
    for target in ("pain", "chronic-pain", "abdominal-pain"):
        await RelationService(db_session).create(RelationWrite(
            source_id=src.id, kind="treats", direction="supports", confidence=0.8,
            roles=[RoleRevisionWrite(entity_id=e["duloxetine"].id, role_type="agent"),
                   RoleRevisionWrite(entity_id=e[target].id, role_type="target")],
        ))
    await EntitySubsumptionService(db_session).add_link(e["chronic-pain"].id, e["pain"].id, origin="manual")
    await EntityDecompositionService(db_session).decompose(
        e["abdominal-pain"].id, e["pain"].id, qualifier_key="location", qualifier_value="abdominal"
    )
    await db_session.commit()

    service = InferenceService(db_session)
    read = await service.infer_for_entity(e["pain"].id)
    assert len(read.claim_inferences) == 2  # direct + abdominal subgroup, unchanged
    assert read.rollup_claims == []  # served apart
    rollups = await service.rollups_for_entity(e["pain"].id)
    assert len(rollups) == 1
    rollup = rollups[0]
    assert sorted(b.component for b in rollup.breakdown) == ["direct", "subgroup", "subtype"]
    assert rollup.finding_count == 3

    claim = await service.get_claim(e["pain"].id, rollup.claim_id)
    assert claim is not None and len(claim.evidence) == 3
    # explanations show what each source said: the subtype relation still names chronic-pain
    assert any(
        r.entity_id == e["chronic-pain"].id for ev in claim.evidence for r in ev.relation.roles
    )


@pytest.mark.asyncio
async def test_rollups_endpoint(db_session):
    from httpx import ASGITransport, AsyncClient

    from app.database import get_db
    from app.main import app

    entities = EntityService(db_session)
    e = {s: await entities.create(EntityWrite(slug=s)) for s in ("duloxetine", "pain", "chronic-pain")}
    src = await SourceService(db_session).create(SourceWrite(kind="study", title="T", url="https://example.com/t"))
    await RelationService(db_session).create(RelationWrite(
        source_id=src.id, kind="treats", direction="supports", confidence=0.8,
        roles=[RoleRevisionWrite(entity_id=e["duloxetine"].id, role_type="agent"),
               RoleRevisionWrite(entity_id=e["chronic-pain"].id, role_type="target")],
    ))
    await EntitySubsumptionService(db_session).add_link(e["chronic-pain"].id, e["pain"].id, origin="manual")
    await db_session.commit()

    async def _db():
        yield db_session

    app.dependency_overrides[get_db] = _db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/inferences/entity/pain/rollups")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    [claim] = response.json()
    assert [b["entity_slug"] for b in claim["breakdown"]] == ["chronic-pain"]
