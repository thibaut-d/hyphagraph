"""Treatment findings read by outcome domain (TODO-outcome-domains.md, DOM-3)."""
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

from app.schemas.relation import RelationRead, RoleRevisionRead
from app.services.inference.domains import build_domain_reading

NOW = datetime.now(timezone.utc)
DRUG, FM, PLACEBO = uuid4(), uuid4(), uuid4()
SQ, SD, SDUR, FIQ, DEP, LBP, PAIN, DIZZY, SAFETY, NURSE = (uuid4() for _ in range(10))
SLUGS = {DRUG: "pregabalin", FM: "fibromyalgia", PLACEBO: "placebo", SQ: "sleep-quality",
         SD: "sleep-disturbances", SDUR: "sleep-duration", FIQ: "fiq", DEP: "depressive-symptoms",
         LBP: "low-back-pain", PAIN: "pain", DIZZY: "dizziness", SAFETY: "safety", NURSE: "nurse"}


def link(domain, link_type="aspect"):
    return SimpleNamespace(domain_key=domain, link_type=link_type)


LINKS = {
    SQ: [link("sleep")], SD: [link("sleep")], SDUR: [link("sleep")], PAIN: [link("pain")],
    DEP: [link("depression")], SAFETY: [link("adverse_events")],
    FIQ: [link("pain", "covers"), link("fatigue", "covers"), link("sleep", "covers")],
}


def treats(target, *, source, direction="supports", placebo=False, design=None, kind="treats", agent=DRUG):
    rid = uuid4()
    roles = [("agent", agent), ("target", target), ("condition", FM)] + ([("control_group", PLACEBO)] if placebo else [])
    return RelationRead(
        id=rid, created_at=NOW, updated_at=NOW, source_id=source, kind=kind, direction=direction,
        confidence=0.8, evidence_context={"statement_kind": "finding", **({"study_design": design} if design else {})},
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
    other = rel.model_copy(update={"kind": "associated_with", "id": uuid4()})
    domains, composites = read([treats(LBP, source=uuid4()), other])
    assert domains == [] and composites == []


# --- Review overlap pools reviews and retains trials after the latest synthesis.

def test_reviews_are_pooled_into_one_weighted_vote():
    old_ma, old_sr, new_ma, narrative = uuid4(), uuid4(), uuid4(), uuid4()
    designs = {old_ma: ("meta_analysis", 2010), old_sr: ("systematic_review", 2013),
               new_ma: ("meta_analysis", 2017), narrative: ("review", 2020)}
    relations = [
        treats(SQ, source=old_ma), treats(SQ, source=old_sr, direction="contradicts"),
        treats(SQ, source=new_ma, direction="supports"), treats(SQ, source=narrative),
    ]
    sleep = build_domain_reading(relations, LINKS, {}, SLUGS, designs)[0][0]
    assert sleep.source_count == 4 and sleep.counted_studies == 1 and sleep.review_count == 4
    assert sleep.reviews_agreeing == 3 and sleep.reviews_disagreeing == 1
    assert sleep.lead_design == "meta_analysis"  # the heaviest review (meta-analyses: 1.25 each)
    # pooled: (1.25 + 1.25 + 0.25 - 1.0) / 3.75; old_sr is 1.0 / 3.75 = 27 % against: divergent
    assert round(sleep.score, 3) == round(1.75 / 3.75, 3) and sleep.contested and sleep.mixed_studies == 1


def test_trial_after_the_lead_synthesis_still_votes():
    ma, old_trial, new_trial = uuid4(), uuid4(), uuid4()
    designs = {ma: ("meta_analysis", 2015), old_trial: ("trial", 2012), new_trial: ("trial", 2020)}
    relations = [treats(SQ, source=ma), treats(SQ, source=old_trial),
                 treats(SQ, source=new_trial, direction="contradicts")]
    sleep = build_domain_reading(relations, LINKS, {}, SLUGS, designs)[0][0]
    assert sleep.counted_studies == 2 and sleep.set_aside_agreeing == 1 and sleep.review_count == 1
    assert sleep.supporting_studies == 1 and sleep.contradicting_studies == 1


def test_without_synthesis_every_study_votes():
    a, b = uuid4(), uuid4()
    sleep = build_domain_reading([treats(SQ, source=a), treats(SQ, source=b)], LINKS, {}, SLUGS,
                                 {a: ("trial", 2019), b: (None, 2020)})[0][0]
    assert sleep.counted_studies == 2 and sleep.lead_source_id is None


def test_design_from_publication_types():
    from app.utils.study_design import design_from_publication_types as d
    assert d(["Journal Article", "Meta-Analysis", "Systematic Review"]) == "meta_analysis"
    assert d(["Network Meta-Analysis", "Systematic Review"]) == "meta_analysis"
    assert d(["Network Meta-Analysis", "Retracted Publication"]) == "withdrawn"
    assert d(["Systematic Review"]) == "systematic_review"
    assert d(["Review"]) == "review"
    assert d(["Randomized Controlled Trial"]) == "trial"
    assert d(["Journal Article"]) == "other"
    assert d([]) is None


def test_withdrawn_review_never_leads_and_a_trial_reported_by_a_review_is_a_trial():
    """Pregabalin vs placebo, pain (dev data 2026-12-03): a withdrawn 2017 Cochrane review
    and a 2017 paediatric review reporting a single trial must not override the 2013 review."""
    ma2013, withdrawn, paediatric = uuid4(), uuid4(), uuid4()
    designs = {ma2013: ("meta_analysis", 2013), withdrawn: ("withdrawn", 2017),
               paediatric: ("systematic_review", 2017)}
    relations = [
        treats(SQ, source=ma2013, design="systematic_review"),
        treats(SQ, source=withdrawn, design="systematic_review"),
        treats(SQ, source=paediatric, design="randomized_controlled_trial", direction="neutral"),
    ]
    sleep = build_domain_reading(relations, LINKS, {}, SLUGS, designs)[0][0]
    assert sleep.lead_source_id == ma2013 and sleep.lead_year == 2013 and sleep.review_count == 1
    assert sleep.counted_studies == 2 and sleep.set_aside_agreeing == 0  # withdrawn: not even set aside
    assert sleep.supporting_studies == 1 and sleep.neutral_studies == 1
    assert d_withdrawn() == "withdrawn"


def d_withdrawn():
    from app.utils.study_design import design_from_publication_types
    return design_from_publication_types(["Journal Article", "Systematic Review"], "WITHDRAWN: Anticonvulsants")


def test_adverse_effects_of_a_treatment_are_read_as_harms():
    a, b, c = uuid4(), uuid4(), uuid4()
    relations = [
        treats(SQ, source=a),                                        # makes DRUG a treatment here
        treats(DIZZY, source=a, kind="increases_risk"),              # more dizziness: harm
        treats(SAFETY, source=b),                                    # "safe": no excess harm
        treats(DIZZY, source=c, kind="increases_risk", agent=NURSE),  # not a treatment of the reading
        treats(DIZZY, source=c, kind="causes", agent=FM),             # the condition itself
    ]
    domains, _ = read(relations)
    harms = next(d for d in domains if d.domain_key == "adverse_events")
    assert harms.kind == "increases_risk" and harms.source_count == 2
    assert harms.supporting_studies == 1 and harms.contradicting_studies == 1
    assert {p.entity_slug: p.component for p in harms.breakdown} == {"dizziness": "harm", "safety": "aspect"}
    assert all(d.participants[0].entity_id == DRUG for d in domains)


def test_review_weight_follows_what_the_review_reports():
    from app.utils.study_design import review_weight as w
    assert w("withdrawn") == 0 and w("review") == 0.25
    assert w("systematic_review") == 1.0 and w("meta_analysis") == 1.25
    assert w("systematic_review", {"systematic_search": False}) == 0.25
    full = {"n_studies": 99, "risk_of_bias": True, "grade": True, "meta_analysis": True}
    assert w("systematic_review", full) == 2.25 * 1.5
    assert w("meta_analysis", {"n_studies": 1, "meta_analysis": True}) < w("meta_analysis", {"n_studies": 30})
