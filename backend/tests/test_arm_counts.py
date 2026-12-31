"""PERS-01: excess of a harm computed from the counts a source prints, never by the model."""
import pytest

from app.llm.schemas import (
    BatchExtractionResponse,
    ExtractedEntity,
    ExtractedRelation,
    ExtractedRelationEvidenceContext,
    ExtractedRole,
)
from app.services.extraction_canonicalizer import ExtractionCanonicalizer
from app.services.extraction_semantic_normalizer import ExtractionSemanticNormalizer
from app.utils.arm_counts import counts_printed_in, newcombe_risk_difference

DIZZINESS = (
    "Dizziness was reported by 93/186 (50%) participants receiving pregabalin 600 mg/day "
    "and 28/184 (15%) receiving placebo."
)
DIZZINESS_COUNTS = {"agent_events": 93, "agent_total": 186, "control_events": 28, "control_total": 184}


@pytest.mark.parametrize(
    ("counts", "expected"),
    [
        # Newcombe RG. Stat Med 1998;17:873-90, table II, method 10.
        ((56, 70, 48, 80), (0.2000, 0.0524, 0.3339)),
        ((9, 10, 3, 10), (0.6000, 0.1705, 0.8090)),
        ((10, 10, 0, 10), (1.0000, 0.6075, 1.0000)),
    ],
)
def test_interval_matches_published_values(counts, expected):
    assert newcombe_risk_difference(*counts) == pytest.approx(expected, abs=5e-5)


def test_interval_is_antisymmetric_and_covers_zero_when_no_event_occurs():
    d, low, high = newcombe_risk_difference(93, 186, 28, 184)
    assert newcombe_risk_difference(28, 184, 93, 186) == pytest.approx((-d, -high, -low))
    d, low, high = newcombe_risk_difference(0, 49, 0, 50)
    assert d == 0 and low < 0 < high


@pytest.mark.parametrize("counts", [(1, 0, 1, 10), (11, 10, 1, 10), (-1, 10, 1, 10), (1, 10, 11, 10)])
def test_impossible_counts_are_refused(counts):
    with pytest.raises(ValueError):
        newcombe_risk_difference(*counts)


def test_counts_must_be_printed_as_counts():
    assert counts_printed_in(DIZZINESS, (93, 186, 28, 184))
    assert counts_printed_in("120/1,250 versus 60/1,248.", (120, 1250, 60, 1248))
    assert not counts_printed_in(DIZZINESS, (94, 186, 28, 184))
    # A percentage and a decimal are not a number of participants.
    assert not counts_printed_in("50% of 186 versus 28/184", (50, 186, 28, 184))
    assert not counts_printed_in("93.5 of 186 versus 28/184", (93, 186, 28, 184))


def _normalize(text=DIZZINESS, counts=DIZZINESS_COUNTS, *, relation_type="causes", extra_roles=(), **context):
    evidence = {"statement_kind": "finding", "finding_polarity": "uncertain", "arm_counts": counts, **context}
    slugs = [("pregabalin", "agent"), ("dizziness", "target"), ("placebo", "control_group"), *extra_roles]
    response = BatchExtractionResponse(
        entities=[
            ExtractedEntity(slug=slug, category="symptom" if role == "target" else "drug", confidence="high", text_span=slug)
            for slug, role in slugs
        ],
        relations=[
            ExtractedRelation(
                relation_type=relation_type,
                roles=[ExtractedRole(entity_slug=slug, role_type=role) for slug, role in slugs],
                confidence="high",
                text_span=text,
                evidence_context=ExtractedRelationEvidenceContext(**evidence),
            )
        ],
    )
    return ExtractionSemanticNormalizer().normalize_batch_response(response)


def _context(*args, **kwargs):
    return _normalize(*args, **kwargs).relations[0].evidence_context


def test_clear_excess_supports_the_harm_and_keeps_the_calculation():
    context = _context()
    assert context.finding_polarity == "supports"
    computed = context.computed_risk_difference
    assert computed.method == "newcombe_wilson_95"
    assert computed.reported_polarity == "uncertain"
    assert computed.difference == pytest.approx(0.3478, abs=1e-4)
    assert 0 < computed.ci_low < computed.difference < computed.ci_high


def test_calculation_survives_a_second_pass_and_the_canonicalizer():
    once = _normalize()
    again = ExtractionSemanticNormalizer().normalize_batch_response(once)
    assert again.relations[0].evidence_context == once.relations[0].evidence_context
    final = ExtractionCanonicalizer().finalize(once, source_text=DIZZINESS)
    assert final.relations[0].evidence_context.computed_risk_difference is not None


@pytest.mark.parametrize(
    ("text", "counts"),
    [
        ("Rhinitis in 45/250 with pregabalin and 45/248 with placebo.", (45, 250, 45, 248)),
        ("Dizziness in 3/20 with pregabalin and 1/20 with placebo.", (3, 20, 1, 20)),
        # Fewer events than the comparator is not evidence that the drug causes the harm.
        ("Dizziness in 28/184 with pregabalin and 93/186 with placebo.", (28, 184, 93, 186)),
    ],
)
def test_without_a_clear_excess_the_finding_stays_uncertain_with_its_interval(text, counts):
    context = _context(text, dict(zip(DIZZINESS_COUNTS, counts)))
    assert context.finding_polarity == "uncertain"
    assert context.computed_risk_difference is not None


@pytest.mark.parametrize(
    "kwargs",
    [
        {"counts": {**DIZZINESS_COUNTS, "agent_events": 94}},
        {"text": DIZZINESS + " The difference was not significant (P = 0.06)."},
        {"text": DIZZINESS + " Counts were pooled."},
        {"text": DIZZINESS + " These counts come from 3 trials."},
        {"statistical_support": "RR 3.3, 95% CI 2.3 to 4.8"},
        {"study_design": "cohort_study"},
        {"extra_roles": [("duloxetine", "agent")]},
        {"extra_roles": [("nausea", "target")]},
        {"statement_kind": "hypothesis"},
        {"relation_type": "treats"},
    ],
)
def test_calculation_is_withheld_when_the_counts_cannot_carry_it(kwargs):
    for relation in _normalize(**kwargs).relations:
        assert relation.evidence_context.finding_polarity == "uncertain"
        assert relation.evidence_context.computed_risk_difference is None


@pytest.mark.parametrize("polarity", ["supports", "neutral", "contradicts", "mixed"])
def test_a_conclusion_read_in_the_source_is_never_overridden(polarity):
    context = _context(finding_polarity=polarity)
    assert context.finding_polarity == polarity
    assert context.computed_risk_difference is None


def test_a_calculation_supplied_by_the_model_is_discarded():
    forged = {
        "method": "newcombe_wilson_95", "difference": 0.9, "ci_low": 0.8, "ci_high": 0.95,
        "reported_polarity": "uncertain",
    }
    assert _context(computed_risk_difference=forged).computed_risk_difference.difference == pytest.approx(0.3478, abs=1e-4)
    assert _context(finding_polarity="supports", computed_risk_difference=forged).computed_risk_difference is None


@pytest.mark.parametrize("counts", [{"agent_events": 93}, {**DIZZINESS_COUNTS, "agent_events": 200}, "93/186"])
def test_unusable_counts_are_logged_without_losing_the_relation(counts, caplog):
    context = _context(counts=counts)
    assert context.arm_counts is None
    assert context.finding_polarity == "uncertain"
    assert "arm_counts" in caplog.text
