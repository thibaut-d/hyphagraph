"""Generic treatment buckets ("current treatments", "available drugs") are not entities."""
import pytest

from app.llm.schemas import BatchExtractionResponse
from app.services.extraction_semantic_normalizer import (
    _VAGUE_TREATMENT_BUCKET_PATTERN,
    ExtractionSemanticNormalizer,
)


@pytest.mark.parametrize("slug", [
    "available-fibromyalgia-drugs",
    "currently-available-fibromyalgia-drugs",
    "current-ivdd-therapies",
    "current-pharmacological-treatments-for-canine-oa",
    "current-pharmacotherapies-for-fibromyalgia",
    "standard-pharmacological-therapies",
    "traditional-pharmacological-treatments",
    "conventional-techniques",
    "nonpharmacologic-treatments",
    "non-pharmacological-interventions",
    "other-therapies",
    "intervention",
    "treatment",
    "other-psychotherapy",
    "non-pharmacologic-conservative-therapies",
])
def test_generic_buckets_match(slug):
    assert _VAGUE_TREATMENT_BUCKET_PATTERN.match(slug)


@pytest.mark.parametrize("slug", [
    "usual-care",
    "enhanced-usual-care",
    "conventional-physiotherapy",
    "standard-interventional-management",
    "transcranial-direct-current-stimulation",
    "traditional-exercise",
    "pregabalin",
    "noninvasive-vagus-nerve-stimulation",
    "pain-neuroscience-education",
    "cognitive-behavioral-therapy",
    "aquatic-exercise-therapy",
])
def test_real_treatments_and_comparators_do_not_match(slug):
    assert not _VAGUE_TREATMENT_BUCKET_PATTERN.match(slug)


def test_relation_whose_agent_is_a_bucket_is_dropped():
    def entity(slug, category):
        return {"slug": slug, "category": category, "confidence": "high", "text_span": slug.replace("-", " ")}

    response = BatchExtractionResponse.model_validate({
        "entities": [entity("current-pharmacological-treatments", "treatment"), entity("fibromyalgia", "disease")],
        "relations": [{
            "relation_type": "treats",
            "roles": [
                {"entity_slug": "current-pharmacological-treatments", "role_type": "agent"},
                {"entity_slug": "fibromyalgia", "role_type": "target"},
            ],
            "confidence": "medium",
            "text_span": "current pharmacological treatments for fibromyalgia are of limited efficacy",
        }],
    })

    normalized = ExtractionSemanticNormalizer().normalize_batch_response(response)

    assert normalized.relations == []
    assert [e.slug for e in normalized.entities] == ["fibromyalgia"]
