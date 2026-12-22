"""Ordinary study extraction on simulated responses, without a model or database."""

from typing import cast

import pytest

from app.llm.prompts import format_batch_extraction_prompt
from app.llm.schemas import validate_batch_extraction
from app.schemas.common_types import JsonObject
from app.services.document_extraction_processing import (
    ExtractedBatch,
    normalize_extracted_batch_context,
)
from app.services.extraction_text_span_validator import ValidationResult

GUIDANCE = "The guideline recommends intervention A for pain."
RELATION: dict[str, object] = {
    "relation_type": "treats",
    "roles": [
        {"entity_slug": "intervention-a", "role_type": "agent"},
        {"entity_slug": "pain", "role_type": "target"},
    ],
    "confidence": "medium",
    "text_span": GUIDANCE,
}


def batch_payload(*relations: dict[str, object]) -> JsonObject:
    # The legacy validator accepts nested responses but annotates only shallow JSON.
    return cast(JsonObject, {"relations": list(relations)})


def test_ordinary_batch_prompt_limits_recommendation_only_extraction() -> None:
    prompt = format_batch_extraction_prompt(GUIDANCE)
    assert GUIDANCE in prompt
    assert (
        "Recommendation-only or screening-only language should usually NOT become a relation"
        in prompt
    )
    assert "unless the same span explicitly states" in prompt


@pytest.mark.parametrize("kind", [None, "recommendation"])
def test_guideline_design_cannot_replace_a_valid_statement_kind(
    kind: str | None, caplog: pytest.LogCaptureFixture
) -> None:
    context = {"study_design": "guideline"}
    if kind is not None:
        context["statement_kind"] = kind
    payload = batch_payload(
        {**RELATION, "evidence_context": context},
        {
            **RELATION,
            "text_span": "The guideline discusses intervention A for pain.",
            "evidence_context": {"study_design": "guideline", "statement_kind": "background"},
        },
    )
    result = validate_batch_extraction(payload)
    assert "Dropping invalid relation" in caplog.text
    [kept] = result.relations
    assert kept.evidence_context is not None
    assert kept.evidence_context.study_design == "guideline"
    assert kept.evidence_context.statement_kind == "background"


def test_preview_can_default_an_untyped_guideline_span_to_a_finding() -> None:
    """Simulate a returned relation despite the prompt. No context was supplied."""
    response = validate_batch_extraction(batch_payload(dict(RELATION)))
    [raw] = response.relations
    assert raw.evidence_context is None
    batch = ExtractedBatch(
        entities=[],
        relations=[raw],
        entity_results=[],
        relation_results=[
            ValidationResult(
                is_valid=True,
                confidence_adjustment=1.0,
                validation_score=1.0,
                flags=[],
                matched_span=GUIDANCE,
            )
        ],
    )
    [normalized] = normalize_extracted_batch_context(batch).relations
    assert normalized.evidence_context is not None
    assert normalized.evidence_context.study_design == "guideline"
    assert normalized.evidence_context.statement_kind == "finding"
