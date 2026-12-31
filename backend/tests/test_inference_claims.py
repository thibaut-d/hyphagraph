"""Claim-level inference: the same claim from several sources adds up, nothing else does."""
from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.schemas.relation import RelationRead, RoleRevisionRead
from app.services.inference.claims import (
    DEFAULT_SOURCE_TRUST,
    compute_claim_inferences,
    group_claims,
)

SSRIS, PAIN, DEPRESSION, FM, PLACEBO, EXERCISE = (uuid4() for _ in range(6))
SLUGS = {SSRIS: "ssris", PAIN: "pain", DEPRESSION: "depression", FM: "fibromyalgia",
         PLACEBO: "placebo", EXERCISE: "exercise"}
NOW = datetime.now(timezone.utc)


def relation(kind, roles, *, direction="supports", confidence=0.8, source=None, statement="finding"):
    relation_id = uuid4()
    return RelationRead(
        id=relation_id,
        created_at=NOW,
        updated_at=NOW,
        source_id=source or uuid4(),
        kind=kind,
        direction=direction,
        confidence=confidence,
        evidence_context={"statement_kind": statement} if statement else None,
        roles=[
            RoleRevisionRead(
                id=uuid4(), relation_revision_id=relation_id,
                entity_id=entity_id, role_type=role_type, entity_slug=SLUGS[entity_id],
            )
            for role_type, entity_id in roles
        ],
    )


def ssris_treat_pain(**kwargs):
    return relation("treats", [("agent", SSRIS), ("target", PAIN), ("condition", FM)], **kwargs)


def test_same_claim_from_several_sources_is_one_inference():
    a, b = uuid4(), uuid4()
    claims = compute_claim_inferences(
        [ssris_treat_pain(source=a), ssris_treat_pain(source=b)], {a: 0.9, b: 0.9}
    )
    assert len(claims) == 1
    claim = claims[0]
    assert claim.kind == "treats"
    assert {(p.role_type, p.entity_slug) for p in claim.participants} == {
        ("agent", "ssris"), ("target", "pain"), ("condition", "fibromyalgia"),
    }
    assert claim.score == pytest.approx(1.0)
    assert claim.source_count == 2
    assert claim.coverage == pytest.approx(2 * 0.9 * 0.8)


def test_different_outcomes_are_different_claims():
    claims = compute_claim_inferences(
        [ssris_treat_pain(), relation("treats", [("agent", SSRIS), ("target", DEPRESSION), ("condition", FM)])],
        {},
    )
    assert len(claims) == 2


def test_efficacy_and_adverse_effects_are_not_mixed():
    claims = compute_claim_inferences(
        [ssris_treat_pain(), relation("causes", [("agent", SSRIS), ("target", PAIN)])], {}
    )
    assert sorted(c.kind for c in claims) == ["causes", "treats"]


def test_null_finding_pulls_the_score_towards_zero():
    a, b = uuid4(), uuid4()
    claim = compute_claim_inferences(
        [ssris_treat_pain(source=a), ssris_treat_pain(source=b, direction="neutral")], {a: 0.8, b: 0.8}
    )[0]
    assert claim.score == pytest.approx(0.5)
    assert claim.neutral_count == 1
    assert claim.disagreement == pytest.approx(0.0)  # a null result does not contradict


def test_contradiction_is_measured():
    claim = compute_claim_inferences(
        [ssris_treat_pain(), ssris_treat_pain(direction="contradicts")], {}
    )[0]
    assert claim.score == pytest.approx(0.0)
    assert claim.disagreement == pytest.approx(1.0)
    assert (claim.supporting_count, claim.contradicting_count) == (1, 1)


def test_context_statements_are_listed_but_weigh_nothing():
    claim = compute_claim_inferences(
        [ssris_treat_pain(), ssris_treat_pain(direction="contradicts", statement="background")], {}
    )[0]
    assert claim.score == pytest.approx(1.0)
    assert (claim.finding_count, claim.context_count) == (1, 1)
    assert len(claim.relation_ids) == 2


def test_relation_without_extraction_context_counts_as_finding():
    claim = compute_claim_inferences([ssris_treat_pain(statement=None)], {})[0]
    assert claim.finding_count == 1


def test_trusted_sources_weigh_more():
    strong, weak = uuid4(), uuid4()
    claim = compute_claim_inferences(
        [ssris_treat_pain(source=strong), ssris_treat_pain(source=weak, direction="contradicts")],
        {strong: 1.0, weak: 0.4},
    )[0]
    assert claim.score == pytest.approx((1.0 - 0.4) / 1.4)


def test_unknown_source_trust_uses_default():
    claim = compute_claim_inferences([ssris_treat_pain(confidence=1.0)], {})[0]
    assert claim.coverage == pytest.approx(DEFAULT_SOURCE_TRUST)


def test_active_comparators_are_one_claim_and_listed():
    claims = compute_claim_inferences(
        [
            relation("treats", [("agent", SSRIS), ("target", PAIN), ("condition", FM), ("control_group", EXERCISE)]),
            relation("treats", [("agent", SSRIS), ("target", PAIN), ("condition", FM), ("control_group", DEPRESSION)]),
        ],
        {},
    )
    assert len(claims) == 1
    assert claims[0].comparator_category == "active"
    assert {c.entity_slug for c in claims[0].comparators} == {"exercise", "depression"}


def test_placebo_and_active_comparisons_are_different_claims():
    """'better than placebo' and 'no better than exercise' must not average to 0.5."""
    claims = compute_claim_inferences(
        [
            relation("treats", [("agent", SSRIS), ("target", PAIN), ("condition", FM), ("control_group", PLACEBO)]),
            relation("treats", [("agent", SSRIS), ("target", PAIN), ("condition", FM), ("control_group", EXERCISE)],
                     direction="neutral"),
            relation("treats", [("agent", SSRIS), ("target", PAIN), ("condition", FM)]),
        ],
        {},
    )
    by_category = {c.comparator_category: c for c in claims}
    assert set(by_category) == {"placebo", "active", "unspecified"}
    assert by_category["placebo"].score == pytest.approx(1.0)
    assert by_category["active"].score == pytest.approx(0.0)


def test_claim_id_is_stable_across_calls():
    first = group_claims([ssris_treat_pain()], {})[0].claim_id
    second = group_claims([ssris_treat_pain()], {})[0].claim_id
    assert first == second


def test_claims_are_ordered_by_evidence_weight():
    a, b = uuid4(), uuid4()
    claims = compute_claim_inferences(
        [
            relation("treats", [("agent", SSRIS), ("target", DEPRESSION)], source=a),
            ssris_treat_pain(source=a),
            ssris_treat_pain(source=b),
        ],
        {},
    )
    assert claims[0].finding_count == 2


def test_a_source_repeating_a_claim_votes_once():
    """Results + conclusion of the same abstract must not double the weight."""
    a, b = uuid4(), uuid4()
    claim = compute_claim_inferences(
        [
            ssris_treat_pain(source=a),
            ssris_treat_pain(source=a),
            ssris_treat_pain(source=b, direction="contradicts"),
        ],
        {a: 0.8, b: 0.8},
    )[0]
    assert claim.score == pytest.approx(0.0)  # one vote each way
    assert claim.coverage == pytest.approx(2 * 0.8 * 0.8)
    assert claim.finding_count == 3
    assert claim.source_count == 2


def test_different_findings_of_one_source_keep_their_own_votes():
    """Positive in one subgroup, negative in another: the contradiction stays visible."""
    a = uuid4()
    claim = compute_claim_inferences(
        [ssris_treat_pain(source=a), ssris_treat_pain(source=a, direction="contradicts")], {a: 1.0}
    )[0]
    assert claim.score == pytest.approx(0.0)
    assert claim.disagreement == pytest.approx(1.0)


def test_effective_weights_share_a_vote_between_identical_findings():
    a = uuid4()
    first, second = ssris_treat_pain(source=a), ssris_treat_pain(source=a)
    background = ssris_treat_pain(source=a, statement="background")
    claim = group_claims([first, second, background], {a: 1.0})[0]
    weights = claim.effective_weights()
    assert weights[first.id] == pytest.approx(0.4)
    assert weights[second.id] == pytest.approx(0.4)
    assert weights[background.id] == 0.0
    assert sum(weights.values()) == pytest.approx(claim.to_inference().coverage)


# --- subgroup qualifiers from split compound entities (TODO-graph-consolidation.md, GC-2d)

def test_claim_id_without_subgroup_is_unchanged():
    """Existing claims must keep their ids: the identity only grows when a subgroup is set."""
    import hashlib

    from app.services.inference.claims import comparator_category

    rel = ssris_treat_pain()
    rel.scope = {"timeframe": "3 months", "outcome_measure": "VAS"}  # free text: not part of the key
    core = sorted((r.role_type, str(r.entity_id)) for r in rel.roles)
    legacy = hashlib.sha1(repr((rel.kind, tuple(core), comparator_category(rel))).encode()).hexdigest()[:16]
    claim = group_claims([rel], {})[0]
    assert claim.claim_id == legacy
    assert claim.qualifiers == []


def test_subgroup_on_a_key_role_is_a_separate_claim():
    plain = ssris_treat_pain()
    abdominal = ssris_treat_pain()
    abdominal.scope = {"subgroup.target.location": "Abdominal "}
    claims = compute_claim_inferences([plain, abdominal], {})
    assert len(claims) == 2
    qualified = next(c for c in claims if c.qualifiers)
    assert [(q.role_type, q.key, q.value) for q in qualified.qualifiers] == [("target", "location", "abdominal")]


def test_same_subgroup_from_several_sources_adds_up():
    a, b = uuid4(), uuid4()
    first, second = ssris_treat_pain(source=a), ssris_treat_pain(source=b)
    first.scope = {"subgroup.target.location": "abdominal"}
    second.scope = {"subgroup.target.location": "ABDOMINAL"}
    claims = compute_claim_inferences([first, second], {a: 0.9, b: 0.9})
    assert len(claims) == 1 and claims[0].source_count == 2


def test_subgroup_on_a_non_key_role_does_not_split_the_claim():
    plain = ssris_treat_pain()
    other = ssris_treat_pain()
    other.scope = {"subgroup.population.severity": "severe"}  # population is a qualifier role
    claims = compute_claim_inferences([plain, other], {})
    assert len(claims) == 1 and claims[0].qualifiers == []


# Free-text comparators and within-group findings (audit 2026-12-06).

def _with(rel, *, scope=None, assertion=None):
    update = {}
    if scope is not None:
        update["scope"] = scope
    if assertion is not None:
        update["evidence_context"] = {"statement_kind": "finding", "assertion_text": assertion}
    return rel.model_copy(update=update)


@pytest.mark.parametrize("text, category", [
    ("usual care", "active"),
    ("usual therapy control group", "active"),
    ("placebo", "placebo"),
    ("waiting list or no intervention", "placebo"),
    ("usual care, waiting list, or placebo", "active"),
    ("the control", "unspecified"),
    ("other groups", "unspecified"),
    ("control group", "unspecified"),
])
def test_free_text_comparator_sets_the_category(text, category):
    from app.services.inference.claims import comparator_category

    assert comparator_category(_with(ssris_treat_pain(), scope={"comparator": text})) == category


def test_free_text_comparator_is_shown_and_splits_the_claim():
    a, b = uuid4(), uuid4()
    claims = compute_claim_inferences(
        [_with(ssris_treat_pain(source=a), scope={"comparator": "usual care"}), ssris_treat_pain(source=b)], {}
    )
    by_category = {c.comparator_category: c for c in claims}
    assert set(by_category) == {"active", "unspecified"}
    assert by_category["active"].comparator_texts == ["usual care"]
    assert by_category["unspecified"].comparator_texts == []


def test_comparator_entity_wins_over_free_text():
    from app.services.inference.claims import comparator_category, comparator_texts

    rel = relation("treats", [("agent", SSRIS), ("target", PAIN), ("condition", FM), ("control_group", PLACEBO)])
    rel = _with(rel, scope={"comparator": "usual care"})
    assert comparator_category(rel) == "placebo"
    assert comparator_texts(rel) == []


def test_free_text_comparator_is_ignored_outside_treatment_kinds():
    from app.services.inference.claims import comparator_category

    rel = relation("associated_with", [("agent", SSRIS), ("target", PAIN), ("condition", FM)])
    assert comparator_category(_with(rel, scope={"comparator": "healthy controls"})) == "unspecified"


@pytest.mark.parametrize("text, within", [
    ("In fibromyalgia patients, the Ba-Duan-Jin group showed significant improvement in pain after treatment.", True),
    ("Improvement in pain extent persisted at week 8 in the Baduanjin group of adults with FMS.", True),
    ("Participants showed a significant within-group reduction in pain severity.", True),
    ("Pain decreased from baseline to week 12.", True),
    ("Pain decreased from baseline more than with placebo.", False),
    ("The exercise group improved more than the usual care group.", False),
    ("Duloxetine reduced pain compared with placebo.", False),
    ("Pain decreased in the treatment group and in the placebo group.", False),
    ("Duloxetine reduced pain in adults with fibromyalgia.", False),
])
def test_within_group_findings_are_recognised(text, within):
    from app.services.inference.claims import is_within_group

    assert is_within_group(_with(ssris_treat_pain(), assertion=text)) is within


def test_within_group_finding_counts_at_half_weight():
    from app.services.inference.claims import WITHIN_GROUP_FACTOR

    a, b = uuid4(), uuid4()
    within = _with(ssris_treat_pain(source=a), assertion="The SSRI group showed significant improvement in pain.")
    between = _with(ssris_treat_pain(source=b), assertion="SSRIs reduced pain compared with placebo.")
    [claim] = compute_claim_inferences([within, between], {a: 1.0, b: 1.0})
    assert claim.coverage == pytest.approx(0.8 + 0.8 * WITHIN_GROUP_FACTOR)
    assert claim.within_group_count == 1


# Before/after comparisons (CANN-COMPARATEUR-INITIAL). Wordings recorded on real relations.

OWN_STATE_TEXTS = [
    "baseline",
    "Within-arm baseline",
    "Pre-treatment baseline (single-group pre-post design, no control arm)",
    "Baseline before treatment (within-group pre/post change, no control)",
    "Baseline of the same placebo arms (no untreated control)",
    "Baseline (within sham arms)",
    "baseline, within arm",
    "each dog's own baseline",
    "same patients at baseline",
    "Pretreatment values within the same arm",
    "Preoperative AMH of the same women (within 1 month before surgery)",
    "Pre-treatment (within-group)",
    "before treatment",
    "Before-and-after within the training group",
    "the patients' own state before implantation",
    "same patients before intrathecal baclofen",
    "6 months before treatment",
    "Initial assessment, both arms",
    "None (within-arm change from baseline)",
    "None: within-group pre- vs post-intervention change (no control comparison)",
]


@pytest.mark.parametrize("text", OWN_STATE_TEXTS)
def test_own_state_before_treatment_is_not_another_treatment(text):
    from app.services.inference.claims import comparator_category, comparator_texts, is_within_group

    rel = _with(ssris_treat_pain(), scope={"comparator": text}, assertion="Pain was lower with SSRIs.")
    assert comparator_category(rel) == "unspecified"
    assert comparator_texts(rel) == []
    assert is_within_group(rel) is True


@pytest.mark.parametrize("text", ["none", "None (single-arm pooled proportion)", "none, observational studies"])
def test_no_comparator_is_not_another_treatment_nor_a_before_after_change(text):
    from app.services.inference.claims import comparator_category, comparator_texts, is_within_group

    rel = _with(ssris_treat_pain(), scope={"comparator": text}, assertion="Pain improved in 60% of patients.")
    assert comparator_category(rel) == "unspecified"
    assert comparator_texts(rel) == []
    assert is_within_group(rel) is False


@pytest.mark.parametrize("text, category", [
    ("No pretreatment (standard IVF/ICSI protocol only)", "active"),
    ("GnRH agonist pretreatment before IVF", "active"),
    ("Progestins before IVF", "active"),
    ("saline before incision", "active"),
    ("Noneducational interventions", "active"),
    ("Same background treatment without TGP", "active"),
    ("Pre-treatment values or control diet", "active"),
    ("Normal diet or the same patients before LFD", "active"),
    ("placebo and baseline", "active"),
    ("Within-group change modelled against zero dose", "active"),
    ("placebo pre-treatment", "placebo"),
])
def test_other_treatments_and_mixed_comparators_keep_their_category(text, category):
    from app.services.inference.claims import comparator_category, is_within_group

    rel = _with(ssris_treat_pain(), scope={"comparator": text}, assertion="SSRIs reduced pain.")
    assert comparator_category(rel) == category
    assert is_within_group(rel) is False


def test_before_after_finding_leaves_the_active_claim_and_counts_half():
    from app.services.inference.claims import WITHIN_GROUP_FACTOR

    a, b = uuid4(), uuid4()
    claims = compute_claim_inferences(
        [
            _with(ssris_treat_pain(source=a), scope={"comparator": "baseline"}, assertion="Pain was lower."),
            _with(ssris_treat_pain(source=b), scope={"comparator": "usual care"}, assertion="Pain was lower."),
        ],
        {a: 1.0, b: 1.0},
    )
    by_category = {c.comparator_category: c for c in claims}
    assert set(by_category) == {"active", "unspecified"}
    assert by_category["active"].comparator_texts == ["usual care"]
    assert by_category["active"].source_count == 1
    assert by_category["unspecified"].within_group_count == 1
    assert by_category["unspecified"].coverage == pytest.approx(0.8 * WITHIN_GROUP_FACTOR)


def test_control_entity_wins_over_a_baseline_text():
    from app.services.inference.claims import comparator_category, is_within_group

    rel = relation("treats", [("agent", SSRIS), ("target", PAIN), ("condition", FM), ("control_group", PLACEBO)])
    rel = _with(rel, scope={"comparator": "baseline"}, assertion="SSRIs reduced pain.")
    assert comparator_category(rel) == "placebo"
    assert is_within_group(rel) is False


def test_baseline_text_outside_treatment_kinds_changes_nothing():
    from app.services.inference.claims import comparator_category, is_within_group

    rel = relation("causes", [("agent", SSRIS), ("target", PAIN)])
    rel = _with(rel, scope={"comparator": "baseline"}, assertion="Pain was higher.")
    assert comparator_category(rel) == "unspecified"
    assert is_within_group(rel) is False


def test_long_repetitive_comparator_is_read_quickly():
    """Free text from imports must not make a request hang (regex backtracking)."""
    import time

    from app.services.inference.claims import comparator_category

    started = time.perf_counter()
    for text in ("the patients' own " * 2000 + "x", "own own " * 3000 + "x", "pre-a " * 3000 + "x",
                 "pre-treatment " + "of the same x " * 2000, "None " + "before " * 3000):
        comparator_category(_with(ssris_treat_pain(), scope={"comparator": text}))
    assert time.perf_counter() - started < 5


# Real wordings of scope.comparator on "causes" findings of the site, 31 December 2026.
@pytest.mark.parametrize("text", [
    "Placebo", "Placebo or sham", "placebo (PBO)", "Placebo or no treatment", "Placebo/control",
    "Placebo (saline or vehicle injections at matched sites)", "placebo cannabis", "matched placebo",
    "Placebo (per-arm rates, no between-arm test)", "vehicle-treated mice", "sham-operated rats",
    "untreated control rats", "no intervention", "waitlist (delayed cannabis)", "Placebo (0.9% saline injection)",
])
def test_adverse_effect_against_a_written_placebo(text):
    from app.services.inference.claims import comparator_category, comparator_texts

    rel = _with(relation("causes", [("agent", SSRIS), ("target", PAIN)]), scope={"comparator": text})
    assert comparator_category(rel) == "placebo"
    assert comparator_texts(rel) == [text]


@pytest.mark.parametrize("text", [
    # another treatment, or a placebo next to one
    "Placebo or usual care", "placebo or active comparator",
    "Amitriptyline 25 mg plus placebo", "Placebo plus trazodone 25 mg", "oral THC 9 mg with placebo CBD",
    "tolterodine as active placebo", "Placebo (sulfasalazine in 1 trial)",
    "Placebo (inert; diphenhydramine active placebo in the lumbar radiculopathy cross-over trial)",
    "Usual care (including wait-list)", "non-cannabis control (placebo in 29 of 32 trials)",
    "Botulinum neurotoxin A (BoNT-A), indirect comparison via placebo",
    # a reference group, the patients themselves, or no comparison
    "wild-type mice", "control group", "baseline before treatment", "No pretreatment",
    "None (placebo arms 17.1%)", "none printed for placebo",
])
def test_adverse_effect_with_any_other_text_stays_unspecified(text):
    from app.services.inference.claims import comparator_category, comparator_texts

    rel = _with(relation("causes", [("agent", SSRIS), ("target", PAIN)]), scope={"comparator": text})
    assert comparator_category(rel) == "unspecified"
    assert comparator_texts(rel) == []


def test_written_placebo_and_placebo_entity_make_one_adverse_effect_claim():
    a, b = uuid4(), uuid4()
    roles = [("agent", SSRIS), ("target", PAIN)]
    claims = compute_claim_inferences(
        [
            _with(relation("causes", roles, source=a), scope={"comparator": "placebo"}),
            relation("causes", [*roles, ("control_group", PLACEBO)], source=b),
        ],
        {a: 1.0, b: 1.0},
    )
    assert [(c.comparator_category, c.source_count) for c in claims] == [("placebo", 2)]


def test_written_placebo_outside_effects_changes_nothing():
    from app.services.inference.claims import comparator_category

    rel = _with(relation("associated_with", [("agent", SSRIS), ("target", PAIN)]), scope={"comparator": "placebo"})
    assert comparator_category(rel) == "unspecified"


def _harm(agent_slug, comparator):
    rel = _with(relation("causes", [("agent", SSRIS), ("target", PAIN)]), scope={"comparator": comparator})
    rel.roles[0].entity_slug = agent_slug
    return rel


@pytest.mark.parametrize("agent, text", [
    ("gestrinone", "Danazol"),
    ("gestrinone", "Other treatment (danazol or leuprolin)"),
    ("oral-progestagens", "GnRH agonists"),
    ("dienogest", "Combined oral contraceptives (COC), not containing dienogest"),
    ("tanezumab", "NSAIDs (naproxen 500 mg b.i.d. or celecoxib 100 mg b.i.d.)"),
    ("etanercept", "Infliximab"),
    ("dexmedetomidine", "fentanyl 5 µg/kg/hour"),
    ("cannabidiol", "oral codeine-acetaminophen 30 to 300 mg every 4 hours"),
    ("eluxadoline", "alverine citrate + simethicone (ACS)"),
    ("tramadol-dipyrone-combination", "tramadol alone or dipyrone alone"),
    ("gnrh-agonist", "GnRHa plus progestogen-only add-back"),
    ("robotic-assisted-laparoscopy", "Conventional laparoscopy"),
    ("yoga", "usual care"),
    ("moxibustion", "Western medicine"),
    ("exercise-therapy", "Cognitive-behavioural therapy"),
])
def test_adverse_effect_against_a_written_treatment(agent, text):
    from app.services.inference.claims import comparator_category, comparator_texts

    assert comparator_category(_harm(agent, text)) == "active"
    assert comparator_texts(_harm(agent, text)) == [text]


@pytest.mark.parametrize("agent, text", [
    # a reference group, or the treated subjects themselves
    ("morphine", "Wild-type mice"), ("morphine", "Saline-treated rats"), ("oxaliplatin", "control group"),
    ("fentanyl", "BIS values before fentanyl administration"), ("tnf-inhibitors", "baseline before treatment"),
    ("morphine", "patients who stopped morphine"), ("fentanyl", "Pre-fentanyl nociceptive threshold"),
    # the studied treatment left out, or given at another dose or by another route
    ("nandrolone", "Morphine without nandrolone"), ("tnf-inhibitors", "No TNFi"), ("non-steroidal-anti-inflammatory-drugs", "No NSAIDs"),
    ("nafarelin", "Nafarelin 400 mcg daily"), ("cannabidiol", "other doses of oral cannabidiol"),
    ("ketamine-bolus", "ketamine as a continuous infusion"), ("gnrh-agonist", "Subcutaneous GnRHa"),
    # an inactive or mixed control, or something the rule does not recognise
    ("butorphanol", "xylazine with saline"), ("topiramate", "Placebo or mebeverine"), ("yoga", "Usual care (including wait-list)"),
    ("laparoscopic-ablation-or-excision", "Diagnostic laparoscopy only"), ("pd128907", "cocaine"),
    ("dp32", "morphine and TRV130"), ("delta-9-tetrahydrocannabinol", "Temsirolimus pre-treatment"), ("thc-cbd-combination", "none printed"), ("targeted-axspa-therapies", "Included network comparators"),
])
def test_adverse_effect_text_that_is_not_clearly_another_treatment(agent, text):
    from app.services.inference.claims import comparator_category, comparator_texts

    assert comparator_category(_harm(agent, text)) == "unspecified"
    assert comparator_texts(_harm(agent, text)) == []


def test_long_comparator_text_is_read_quickly():
    import time

    from app.services.inference.claims import comparator_category

    start = time.perf_counter()
    for text in ("a" * 20000, "morphine " * 3000, "x-" * 10000, "morphine/" * 3000):
        comparator_category(_harm("gestrinone", text))
    assert time.perf_counter() - start < 2
