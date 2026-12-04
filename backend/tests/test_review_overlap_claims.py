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


def test_only_the_most_recent_synthesis_votes_in_the_claim_reading():
    old, new, trial = uuid4(), uuid4(), uuid4()
    designs = {old: ("meta_analysis", 2010), new: ("meta_analysis", 2018), trial: ("trial", 2021)}
    relations = [treats(old, "contradicts"), treats(new), treats(trial)]
    claim = compute_claim_inferences(relations, {}, designs)[0]
    assert claim.source_count == 3 and claim.counted_studies == 2
    assert claim.lead_year == 2018 and claim.lead_design == "meta_analysis"
    assert claim.set_aside_disagreeing == 1 and claim.score == 1.0
    weights = group_claims(relations, {}, designs)[0].effective_weights()
    assert weights[relations[0].id] == 0 and weights[relations[1].id] > 0


def test_without_designs_every_source_votes_as_before():
    a, b = uuid4(), uuid4()
    claim = compute_claim_inferences([treats(a, "contradicts"), treats(b)], {})[0]
    assert claim.counted_studies == 0 and claim.lead_source_id is None and claim.score == 0.0


def test_withdrawn_source_never_votes():
    a, w = uuid4(), uuid4()
    claim = compute_claim_inferences([treats(a), treats(w, "contradicts")], {},
                                     {a: ("trial", 2019), w: ("withdrawn", 2020)})[0]
    assert claim.counted_studies == 1 and claim.score == 1.0


def test_lead_contradicting_two_earlier_reviews_is_contested_not_flipped():
    """Cochrane 2018 (benefits outweighed by harms) against earlier positive reviews."""
    a, b, c, lead = uuid4(), uuid4(), uuid4(), uuid4()
    designs = {a: ("meta_analysis", 2011), b: ("meta_analysis", 2012), c: ("systematic_review", 2014),
               lead: ("meta_analysis", 2018)}
    relations = [treats(a), treats(b), treats(c), treats(lead, "contradicts")]
    claim = compute_claim_inferences(relations, {}, designs)[0]
    assert claim.contested and claim.set_aside_disagreeing == 3 and claim.counted_studies == 1
    assert claim.score == 0.0  # lead -1 against the earlier reviews' +1, equal weight


def test_one_disagreeing_source_is_not_a_contest():
    a, lead = uuid4(), uuid4()
    claim = compute_claim_inferences([treats(a), treats(lead, "contradicts")], {},
                                     {a: ("meta_analysis", 2011), lead: ("meta_analysis", 2018)})[0]
    assert not claim.contested and claim.score == -1.0
