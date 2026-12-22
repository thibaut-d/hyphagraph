"""Review overlap in the general claim reading (inference/review_overlap.py, claims.py)."""
from datetime import datetime, timezone
from uuid import uuid4

from app.schemas.relation import RelationRead, RoleRevisionRead
from app.services.inference.claims import compute_claim_inferences, group_claims

NOW = datetime.now(timezone.utc)
DRUG, PAIN, FM = uuid4(), uuid4(), uuid4()


def treats(source, direction="supports"):
    rid = uuid4()
    return RelationRead(
        id=rid, created_at=NOW, updated_at=NOW, source_id=source, kind="treats", direction=direction,
        confidence=0.8, evidence_context={"statement_kind": "finding"},
        roles=[RoleRevisionRead(id=uuid4(), relation_revision_id=rid, entity_id=e, role_type=r, entity_slug=s)
               for r, e, s in (("agent", DRUG, "drug"), ("target", PAIN, "pain"), ("condition", FM, "fm"))],
    )


def test_reviews_make_one_vote_and_later_trials_vote_alone():
    old, new, trial, early = uuid4(), uuid4(), uuid4(), uuid4()
    designs = {old: ("meta_analysis", 2010), new: ("meta_analysis", 2018), trial: ("trial", 2021),
               early: ("trial", 2009)}
    relations = [treats(old, "contradicts"), treats(new), treats(trial), treats(early)]
    claim = compute_claim_inferences(relations, {}, designs)[0]
    assert claim.source_count == 4 and claim.counted_studies == 2  # the reviews' vote + the 2021 trial
    assert claim.review_count == 2 and claim.set_aside_agreeing + claim.set_aside_disagreeing == 1
    assert claim.contested  # two equal reviews, one each way
    assert claim.score == 0.5  # pool at 0 (equal weights) and the trial at +1
    weights = group_claims(relations, {}, designs)[0].effective_weights()
    assert weights[relations[0].id] == weights[relations[1].id] > 0  # the pool shared by weight
    assert weights[relations[3].id] == 0  # earlier trial: covered by the reviews


def test_better_reported_review_weighs_more():
    """Choice of 2026-12-04: weigh the reviews by what they report, never pick one."""
    small, large = uuid4(), uuid4()
    designs = {small: ("systematic_review", 2019, {"n_studies": 3, "risk_of_bias": False, "grade": False}),
               large: ("meta_analysis", 2015, {"n_studies": 40, "risk_of_bias": True, "grade": True,
                                               "meta_analysis": True})}
    claim = compute_claim_inferences([treats(small, "contradicts"), treats(large)], {}, designs)[0]
    assert claim.lead_source_id == large and claim.lead_year == 2015
    assert 0.3 < claim.score < 1 and not claim.contested  # large's 2.8 against small's 0.8 (< 25 %)
    assert claim.reviews_agreeing == 1 and claim.reviews_disagreeing == 1


def test_without_designs_every_source_votes_as_before():
    a, b = uuid4(), uuid4()
    claim = compute_claim_inferences([treats(a, "contradicts"), treats(b)], {})[0]
    assert claim.counted_studies == 0 and claim.lead_source_id is None and claim.score == 0.0


def test_withdrawn_source_never_votes():
    a, w = uuid4(), uuid4()
    claim = compute_claim_inferences([treats(a), treats(w, "contradicts")], {},
                                     {a: ("trial", 2019), w: ("withdrawn", 2020)})[0]
    assert claim.counted_studies == 1 and claim.score == 1.0


def test_reviews_split_both_ways_are_divergent_and_count_as_mixed():
    """Cochrane 2018 (benefits outweighed by harms) against earlier positive reviews."""
    a, b, c, cochrane = uuid4(), uuid4(), uuid4(), uuid4()
    designs = {a: ("meta_analysis", 2011), b: ("meta_analysis", 2012), c: ("systematic_review", 2014),
               cochrane: ("meta_analysis", 2018)}
    claim = compute_claim_inferences([treats(a), treats(b), treats(c), treats(cochrane, "contradicts")], {}, designs)[0]
    assert claim.contested and claim.review_count == 4 and claim.counted_studies == 1
    assert claim.reviews_agreeing == 3 and claim.reviews_disagreeing == 1
    assert claim.score > 0  # the pooled position leans to the three reviews, no single review decides


def test_one_review_alone_is_not_divergent():
    lead = uuid4()
    claim = compute_claim_inferences([treats(lead, "contradicts")], {}, {lead: ("meta_analysis", 2018)})[0]
    assert not claim.contested and claim.score == -1.0


def test_relation_volume_of_one_review_adds_no_weight():
    """PAIN-MA-79: a network meta-analysis transcribed row by row (league tables, sensitivity
    tables, per-cohort estimates) still casts one vote; only the directions it reports count."""
    big, small = uuid4(), uuid4()
    designs = {big: ("meta_analysis", 2025), small: ("meta_analysis", 2024)}
    few = [treats(big), treats(big, "neutral"), treats(small, "contradicts")]
    many = [*(treats(big) for _ in range(150)), *(treats(big, "neutral") for _ in range(90)),
            treats(small, "contradicts")]
    claim_few = compute_claim_inferences(few, {}, designs)[0]
    claim_many = compute_claim_inferences(many, {}, designs)[0]
    assert claim_many.score == claim_few.score
    assert claim_many.coverage == claim_few.coverage
    assert claim_many.finding_count == 241 and claim_many.source_count == 2
    weights = group_claims(many, {}, designs)[0].effective_weights()
    big_share = sum(w for r, w in weights.items() if r in {x.id for x in many if x.source_id == big})
    small_share = sum(w for r, w in weights.items() if r in {x.id for x in many if x.source_id == small})
    assert big_share == small_share  # equal review weights: the 240 rows share one vote
