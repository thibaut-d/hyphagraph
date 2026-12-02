"""Outcomes add up at the concept they measure; the measured aspect stays a qualifier."""
import pytest

from app.llm.schemas import BatchExtractionResponse
from app.services.extraction_canonicalizer import ExtractionCanonicalizer
from app.utils.outcome_concepts import outcome_base_candidates


@pytest.mark.parametrize("slug,expected", [
    ("pain-intensity", ["pain"]),
    ("average-pain-intensity", ["pain-intensity", "pain"]),
    ("moderate-pain-relief", ["pain-relief", "pain"]),
    ("fifty-percent-pain-reduction", ["percent-pain-reduction", "pain-reduction", "pain"]),
    ("pain", []),
    ("quality-of-life", []),
    ("self-efficacy", []),
    ("pain-interference", []),  # a distinct construct, not a measure of pain
    ("patient-global-improvement", []),  # only generic words would remain
])
def test_candidates(slug, expected):
    assert outcome_base_candidates(slug) == expected


def test_generic_concepts_are_never_targets():
    assert "treatment" not in outcome_base_candidates("treatment-outcomes")


def _entity(slug, category):
    return {"slug": slug, "category": category, "confidence": "high", "text_span": slug.replace("-", " ")}


def test_extraction_attaches_measured_outcome_to_extracted_concept():
    response = BatchExtractionResponse.model_validate({
        "entities": [
            _entity("duloxetine", "drug"), _entity("pain", "symptom"), _entity("average-pain-intensity", "outcome"),
        ],
        "relations": [{
            "relation_type": "treats",
            "roles": [
                {"entity_slug": "duloxetine", "role_type": "agent"},
                {"entity_slug": "average-pain-intensity", "role_type": "target", "source_mention": "average pain intensity"},
            ],
            "confidence": "high",
            "text_span": "Duloxetine reduced average pain intensity.",
        }],
    })

    result = ExtractionCanonicalizer().finalize(response, source_text="Duloxetine reduced average pain intensity.")

    relation = result.relations[0]
    assert ("target", "pain") in {(r.role_type, r.entity_slug) for r in relation.roles}
    assert relation.scope == {"outcome_measure": "average pain intensity"}


def test_outcome_without_extracted_concept_is_left_alone():
    response = BatchExtractionResponse.model_validate({
        "entities": [_entity("duloxetine", "drug"), _entity("pain-intensity", "outcome")],
        "relations": [{
            "relation_type": "treats",
            "roles": [
                {"entity_slug": "duloxetine", "role_type": "agent"},
                {"entity_slug": "pain-intensity", "role_type": "target"},
            ],
            "confidence": "high",
            "text_span": "Duloxetine reduced pain intensity.",
        }],
    })

    result = ExtractionCanonicalizer().finalize(response)

    assert ("target", "pain-intensity") in {(r.role_type, r.entity_slug) for r in result.relations[0].roles}
