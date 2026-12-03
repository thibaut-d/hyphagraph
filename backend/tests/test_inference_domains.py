"""Treatment findings read by outcome domain (TODO-outcome-domains.md, DOM-3)."""
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

from app.schemas.relation import RelationRead, RoleRevisionRead
from app.services.inference.domains import build_domain_reading

NOW = datetime.now(timezone.utc)
DRUG, FM, PLACEBO = uuid4(), uuid4(), uuid4()
SQ, SD, SDUR, FIQ, DEP, LBP, PAIN = (uuid4() for _ in range(7))
SLUGS = {DRUG: "pregabalin", FM: "fibromyalgia", PLACEBO: "placebo", SQ: "sleep-quality",
         SD: "sleep-disturbances", SDUR: "sleep-duration", FIQ: "fiq", DEP: "depressive-symptoms",
         LBP: "low-back-pain", PAIN: "pain"}


def link(domain, link_type="aspect"):
    return SimpleNamespace(domain_key=domain, link_type=link_type)


LINKS = {
    SQ: [link("sleep")], SD: [link("sleep")], SDUR: [link("sleep")], PAIN: [link("pain")],
    DEP: [link("depression")],
    FIQ: [link("pain", "covers"), link("fatigue", "covers"), link("sleep", "covers")],
}


def treats(target, *, source, direction="supports", placebo=False):
    rid = uuid4()
    roles = [("agent", DRUG), ("target", target), ("condition", FM)] + ([("control_group", PLACEBO)] if placebo else [])
    return RelationRead(
        id=rid, created_at=NOW, updated_at=NOW, source_id=source, kind="treats", direction=direction,
        confidence=0.8, evidence_context={"statement_kind": "finding"},
        roles=[RoleRevisionRead(id=uuid4(), relation_revision_id=rid, entity_id=e, role_type=r, entity_slug=SLUGS[e])
               for r, e in roles],
    )


def read(relations):
    return build_domain_reading(relations, LINKS, {}, SLUGS)


def test_one_study_two_aspects_is_one_vote():
    a, b = uuid4(), uuid4()
    domains, _ = read([treats(SQ, source=a), treats(SD, source=a), treats(SQ, source=b)])
    assert len(domains) == 1
    sleep = domains[0]
    assert sleep.domain_key == "sleep" and sleep.source_count == 2 and sleep.supporting_studies == 2
    assert sleep.finding_count == 3 and sleep.score == 1.0
    assert {b.entity_slug: b.source_count for b in sleep.breakdown} == {"sleep-quality": 2, "sleep-disturbances": 1}
    assert {p.role_type for p in sleep.participants} == {"agent", "condition"}


def test_diverging_aspects_in_one_study_are_a_mixed_vote():
    a = uuid4()
    domains, _ = read([treats(SQ, source=a), treats(SDUR, source=a, direction="contradicts")])
    sleep = domains[0]
    assert sleep.mixed_studies == 1 and sleep.supporting_studies == 0 and sleep.score == 0.0
    parts = {b.entity_slug: b for b in sleep.breakdown}
    assert parts["sleep-duration"].contradicting_count == 1 and parts["sleep-quality"].supporting_count == 1


def test_composite_is_never_counted_and_listed_apart():
    domains, composites = read([treats(FIQ, source=uuid4()), treats(SQ, source=uuid4())])
    assert [d.domain_key for d in domains] == ["sleep"] and domains[0].source_count == 1
    assert len(composites) == 1 and composites[0].covers == ["fatigue", "pain", "sleep"]


def test_comparator_categories_stay_apart():
    domains, _ = read([treats(SQ, source=uuid4(), placebo=True), treats(SQ, source=uuid4())])
    assert sorted(d.comparator_category for d in domains) == ["placebo", "unspecified"]


def test_subdomain_reads_in_its_top_domain():
    domains, _ = read([treats(DEP, source=uuid4())])
    assert domains[0].domain_key == "emotional_function"
    assert [(q.key, q.value) for q in domains[0].breakdown[0].qualifiers] == [("domain", "depression")]


def test_unlinked_outcome_or_other_kind_is_left_out():
    rel = treats(SQ, source=uuid4())
    other = rel.model_copy(update={"kind": "causes", "id": uuid4()})
    domains, composites = read([treats(LBP, source=uuid4()), other])
    assert domains == [] and composites == []
