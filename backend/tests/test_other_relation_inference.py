"""PERS-10: an unclassified relation is not a caused harm because its passage names a symptom."""
import pytest

from app.llm.schemas import BatchExtractionResponse, ExtractedEntity, ExtractedRelation, ExtractedRole
from app.services.extraction_semantic_normalizer import ExtractionSemanticNormalizer


def _inferred(agent, target, text, category="outcome"):
    response = BatchExtractionResponse(
        entities=[
            ExtractedEntity(slug=agent, category="treatment", confidence="high", text_span=agent),
            ExtractedEntity(slug=target, category=category, confidence="high", text_span=target),
        ],
        relations=[
            ExtractedRelation(
                relation_type="other",
                roles=[
                    ExtractedRole(entity_slug=agent, role_type="agent"),
                    ExtractedRole(entity_slug=target, role_type="target"),
                ],
                confidence="high",
                text_span=text,
            )
        ],
    )
    return [r.relation_type for r in ExtractionSemanticNormalizer().normalize_batch_response(response).relations]


@pytest.mark.parametrize(
    ("target", "text"),
    [
        ("tolerability", "Acupuncture was well tolerated in patients with tension-type headache."),
        ("safety", "Acupuncture raised no safety concerns and no serious adverse events."),
        ("acceptability", "Acupuncture was acceptable to patients with chronic headache."),
        ("pain", "Acupuncture reduced pain but caused bruising."),
    ],
)
def test_general_safety_and_mixed_wording_stay_unclassified(target, text):
    assert _inferred("acupuncture", target, text) == ["other"]


@pytest.mark.parametrize(
    ("target", "text"),
    [
        ("headache", "Acupuncture reduced headache compared with sham."),
        ("headache", "Acupuncture was effective for headache."),
        ("pain", "Acupuncture improved pain in patients with tension-type headache."),
    ],
)
def test_a_benefit_on_a_symptom_is_a_treatment(target, text):
    assert _inferred("acupuncture", target, text, "symptom") == ["treats"]


@pytest.mark.parametrize(
    ("target", "text"),
    [
        ("nausea", "Nausea was reported by 24% of patients receiving duloxetine."),
        ("headache", "Patients on duloxetine reported more headache, while pain was reduced."),
        ("adverse-events", "Compared with placebo, duloxetine groups reported more adverse events."),
        ("dizziness", "Duloxetine caused dizziness."),
    ],
)
def test_a_reported_harm_is_still_classified_as_caused(target, text):
    assert _inferred("duloxetine", target, text, "symptom") == ["causes"]


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Acupuncture led to fewer adverse events than medication.", "decreases_risk"),
        ("Adverse events were more frequent with acupuncture than with rest.", "increases_risk"),
    ],
)
def test_the_direction_of_a_compared_harm_is_kept(text, expected):
    assert _inferred("acupuncture", "adverse-events", text) == [expected]
