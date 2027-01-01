import pytest

from app.api.document_extraction_dependencies import raise_internal_api_exception
from app.llm.schemas import ExtractedRelationEvidenceContext, validate_batch_extraction
from app.utils.errors import AppException, ErrorCode


def test_validate_batch_extraction_normalizes_confidence_style_evidence_strength_aliases():
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "duloxetine",
                    "summary": "Duloxetine is an antidepressant evaluated in the source.",
                    "category": "drug",
                    "confidence": "high",
                    "text_span": "duloxetine",
                },
                {
                    "slug": "chronic-pain",
                    "summary": "Chronic pain is the condition discussed in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "chronic pain",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "duloxetine", "role_type": "agent"},
                        {"entity_slug": "chronic-pain", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "duloxetine improved chronic pain outcomes",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "finding_polarity": "supports",
                        "evidence_strength": "low",
                    },
                }
            ],
        }
    )

    assert result.relations[0].evidence_context is not None
    assert result.relations[0].evidence_context.evidence_strength == "weak"


def test_validate_batch_extraction_normalizes_slug_shapes_before_schema_validation():
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "5-hydroxytryptophan",
                    "summary": "5-HTP is discussed as a treatment option in the source.",
                    "category": "drug",
                    "confidence": "high",
                    "text_span": "5-hydroxytryptophan",
                },
                {
                    "slug": "GRADE",
                    "summary": "GRADE is the evidence framework referenced by the review.",
                    "category": "other",
                    "confidence": "medium",
                    "text_span": "GRADE",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "5-hydroxytryptophan", "role_type": "agent"},
                        {"entity_slug": "30-percent-pain-relief", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "5-hydroxytryptophan improved 30 percent pain relief",
                }
            ],
        }
    )

    assert result.entities[0].slug == "item-5-hydroxytryptophan"
    assert result.entities[1].slug == "grade"
    assert result.relations[0].roles[0].entity_slug == "item-5-hydroxytryptophan"
    assert result.relations[0].roles[1].entity_slug == "item-30-percent-pain-relief"


def test_validate_batch_extraction_normalizes_textual_sample_size_to_integer():
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "duloxetine",
                    "summary": "Duloxetine is the active treatment discussed in the source.",
                    "category": "drug",
                    "confidence": "high",
                    "text_span": "duloxetine",
                },
                {
                    "slug": "fibromyalgia",
                    "summary": "Fibromyalgia is the target condition in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "fibromyalgia",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "duloxetine", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "duloxetine improved fibromyalgia outcomes",
                    "study_context": {
                        "statement_kind": "finding",
                        "sample_size": "1,474 participants",
                    },
                }
            ],
        }
    )

    assert result.relations[0].evidence_context is not None
    assert result.relations[0].evidence_context.sample_size == 1474


@pytest.mark.parametrize(
    ("raw_statement_kind", "expected_statement_kind"),
    [
        ("conclusion", "finding"),
        ("results", "finding"),
        ("methods", "methodology"),
    ],
)
def test_validate_batch_extraction_normalizes_statement_kind_section_heading_aliases(
    raw_statement_kind: str,
    expected_statement_kind: str,
):
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "probiotics",
                    "summary": "Probiotics are the intervention discussed in the source.",
                    "category": "treatment",
                    "confidence": "high",
                    "text_span": "probiotics",
                },
                {
                    "slug": "fibromyalgia",
                    "summary": "Fibromyalgia is the target condition in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "fibromyalgia",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "probiotics", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "Probiotics were evaluated in people with fibromyalgia.",
                    "evidence_context": {
                        "statement_kind": raw_statement_kind,
                    },
                }
            ],
        }
    )

    assert result.relations[0].evidence_context is not None
    assert result.relations[0].evidence_context.statement_kind == expected_statement_kind


def test_validate_batch_extraction_accepts_legacy_study_context_but_serializes_evidence_context():
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "aspirin",
                    "summary": "Aspirin is the active treatment mentioned in the source.",
                    "category": "drug",
                    "confidence": "high",
                    "text_span": "aspirin",
                },
                {
                    "slug": "pain",
                    "summary": "Pain is the target symptom discussed in the source.",
                    "category": "symptom",
                    "confidence": "high",
                    "text_span": "pain",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "aspirin", "role_type": "agent"},
                        {"entity_slug": "pain", "role_type": "target"},
                    ],
                    "confidence": "high",
                    "text_span": "aspirin reduced pain",
                    "study_context": {
                        "statement_kind": "finding",
                        "evidence_strength": "strong",
                    },
                }
            ],
        }
    )

    relation_dump = result.relations[0].model_dump()

    assert result.relations[0].evidence_context is not None
    assert relation_dump["evidence_context"]["statement_kind"] == "finding"
    assert "study_context" not in relation_dump


def test_validate_batch_extraction_preserves_optional_role_source_mentions():
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "selective-serotonin-reuptake-inhibitors",
                    "summary": "Selective serotonin reuptake inhibitor drug class.",
                    "category": "drug",
                    "confidence": "high",
                    "text_span": "selective serotonin reuptake inhibitors (SSRIs)",
                },
                {
                    "slug": "pain",
                    "summary": "Pain outcome discussed in the source.",
                    "category": "outcome",
                    "confidence": "high",
                    "text_span": "pain",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {
                            "entity_slug": "selective-serotonin-reuptake-inhibitors",
                            "role_type": "agent",
                            "source_mention": "SSRIs",
                        },
                        {
                            "entity_slug": "pain",
                            "role_type": "target",
                            "source_mention": "pain",
                        },
                    ],
                    "confidence": "high",
                    "text_span": "SSRIs reduced pain compared with placebo.",
                }
            ],
        }
    )

    assert result.relations[0].roles[0].source_mention == "SSRIs"
    assert result.relations[0].roles[1].source_mention == "pain"


@pytest.mark.parametrize(
    ("raw_relation_type", "expected_relation_type"),
    [
        ("associated_with", "associated_with"),
        ("correlates_with", "associated_with"),
        ("prevalence_of", "prevalence_in"),
    ],
)
def test_validate_batch_extraction_normalizes_relation_type_aliases(
    raw_relation_type: str,
    expected_relation_type: str,
):
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "dysautonomia",
                    "summary": "Dysautonomia is the focal phenomenon measured in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "dysautonomia",
                },
                {
                    "slug": "fibromyalgia",
                    "summary": "Fibromyalgia is the condition discussed in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "fibromyalgia",
                },
            ],
            "relations": [
                {
                    "relation_type": raw_relation_type,
                    "roles": [
                        {"entity_slug": "dysautonomia", "role_type": "target"},
                        {"entity_slug": "fibromyalgia", "role_type": "condition"},
                    ],
                    "confidence": "medium",
                    "text_span": "Dysautonomia was associated with fibromyalgia.",
                }
            ],
        }
    )

    assert result.relations[0].relation_type == expected_relation_type


def test_validate_batch_extraction_drops_causes_relation_without_agent(caplog):
    """An invalid relation is dropped on its own; the rest of the extraction survives."""
    with caplog.at_level("WARNING"):
        result = validate_batch_extraction(
            {
                "entities": [
                    {
                        "slug": "nausea",
                        "summary": "Nausea is the adverse event mentioned in the source.",
                        "category": "symptom",
                        "confidence": "high",
                        "text_span": "nausea",
                    },
                    {
                        "slug": "placebo",
                        "summary": "Placebo is the comparator mentioned in the source.",
                        "category": "other",
                        "confidence": "high",
                        "text_span": "placebo",
                    },
                ],
                "relations": [
                    {
                        "relation_type": "causes",
                        "roles": [
                            {"entity_slug": "nausea", "role_type": "target"},
                            {"entity_slug": "placebo", "role_type": "control_group"},
                        ],
                        "confidence": "medium",
                        "text_span": "adverse events experienced by participants were not serious",
                    }
                ],
            }
        )

    assert result.relations == []
    assert [entity.slug for entity in result.entities] == ["nausea", "placebo"]
    assert "missing required core roles" in caplog.text


def test_validate_batch_extraction_drops_one_role_relation_before_validation():
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "current-pharmacological-treatments",
                    "summary": "Vague treatment bucket emitted by the model.",
                    "category": "treatment",
                    "confidence": "medium",
                    "text_span": "current pharmacological treatments",
                },
                {
                    "slug": "cannabis-extract",
                    "summary": "Cannabis extract is the intervention discussed in the source.",
                    "category": "drug",
                    "confidence": "high",
                    "text_span": "cannabis extract",
                },
                {
                    "slug": "oa-related-pain",
                    "summary": "Pain related to osteoarthritis.",
                    "category": "symptom",
                    "confidence": "high",
                    "text_span": "OA-related pain",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {
                            "entity_slug": "current-pharmacological-treatments",
                            "role_type": "agent",
                        },
                    ],
                    "confidence": "medium",
                    "text_span": "Current pharmacological treatments are often limited in efficacy.",
                },
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "cannabis-extract", "role_type": "agent"},
                        {"entity_slug": "oa-related-pain", "role_type": "target"},
                    ],
                    "confidence": "high",
                    "text_span": "Cannabis extract did not significantly reduce OA-related pain.",
                },
            ],
        }
    )

    assert len(result.relations) == 1
    assert result.relations[0].roles[0].entity_slug == "cannabis-extract"


@pytest.mark.parametrize("relation_type", ["associated_with", "prevalence_in"])
def test_validate_batch_extraction_downgrades_incomplete_observational_relation_to_other(
    relation_type: str,
):
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "dysautonomia",
                    "summary": "Dysautonomia is the focal phenomenon measured in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "dysautonomia",
                },
                {
                    "slug": "chronic-pain",
                    "summary": "Chronic pain is the condition discussed in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "chronic pain",
                },
            ],
            "relations": [
                {
                    "relation_type": relation_type,
                    "roles": [
                        {"entity_slug": "dysautonomia", "role_type": "target"},
                        {"entity_slug": "chronic-pain", "role_type": "agent"},
                    ],
                    "confidence": "medium",
                    "text_span": "Dysautonomia was associated with chronic pain.",
                }
            ],
        }
    )

    assert result.relations[0].relation_type == "other"
    assert result.relations[0].model_proposed_type == relation_type


def test_validate_batch_extraction_downgrades_observational_relation_without_target():
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "dysautonomia",
                    "summary": "Dysautonomia is the focal phenomenon measured in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "dysautonomia",
                },
                {
                    "slug": "chronic-pain",
                    "summary": "Chronic pain is the condition discussed in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "chronic pain",
                },
            ],
            "relations": [
                {
                    "relation_type": "associated_with",
                    "roles": [
                        {"entity_slug": "dysautonomia", "role_type": "agent"},
                        {"entity_slug": "chronic-pain", "role_type": "condition"},
                    ],
                    "confidence": "medium",
                    "text_span": "Dysautonomia was associated with chronic pain.",
                }
            ],
        }
    )

    assert result.relations[0].relation_type == "other"
    assert result.relations[0].model_proposed_type == "associated_with"


def test_validate_batch_extraction_downgrades_causes_relation_without_target_or_outcome():
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "cannabis-extract",
                    "summary": "Cannabis extract is the intervention discussed in the source.",
                    "category": "drug",
                    "confidence": "high",
                    "text_span": "cannabis extract",
                },
                {
                    "slug": "dogs-with-oa",
                    "summary": "Dogs diagnosed with osteoarthritis.",
                    "category": "population",
                    "confidence": "high",
                    "text_span": "dogs with OA",
                },
            ],
            "relations": [
                {
                    "relation_type": "causes",
                    "roles": [
                        {"entity_slug": "cannabis-extract", "role_type": "agent"},
                        {"entity_slug": "dogs-with-oa", "role_type": "population"},
                    ],
                    "confidence": "medium",
                    "text_span": (
                        "full-spectrum cannabis extract containing CBD and THC is safe "
                        "for use in dogs for up to 90 days"
                    ),
                    "evidence_context": {
                        "statement_kind": "finding",
                        "finding_polarity": "contradicts",
                    },
                }
            ],
        }
    )

    assert result.relations[0].relation_type == "other"
    assert result.relations[0].model_proposed_type == "causes"


def test_validate_batch_extraction_normalizes_verbose_study_design_phrases():
    """LLMs often return prose like 'systematic review and meta-analysis of RCTs'
    instead of a single enum token.  The normalizer must map the highest-specificity
    keyword it finds to the correct enum value."""
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "duloxetine",
                    "summary": "Duloxetine is the active treatment discussed in the source.",
                    "category": "drug",
                    "confidence": "high",
                    "text_span": "duloxetine",
                },
                {
                    "slug": "fibromyalgia",
                    "summary": "Fibromyalgia is the target condition in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "fibromyalgia",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "duloxetine", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "high",
                    "text_span": "duloxetine for fibromyalgia in a systematic review and meta-analysis of randomized controlled trials",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "study_design": "systematic review and meta-analysis of randomized controlled trials",
                    },
                },
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "duloxetine", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "a systematic review of observational data",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "study_design": "systematic review of observational data",
                    },
                },
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "duloxetine", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "a randomized controlled trial",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "study_design": "randomized controlled trial",
                    },
                },
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "duloxetine", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "a double-blind, randomized study",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "study_design": "double-blind, randomized study",
                    },
                },
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "duloxetine", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "a double-blind randomized study",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "study_design": "double_blind_randomized_study",
                    },
                },
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "duloxetine", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "a randomized, double-blind, placebo-controlled crossover design",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "study_design": (
                            "randomized, double-blind, placebo-controlled crossover design"
                        ),
                    },
                },
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "duloxetine", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "a multilevel meta-regression",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "study_design": "multilevel meta-regression",
                    },
                },
            ],
        }
    )

    assert result.relations[0].evidence_context is not None
    # meta-analysis wins over systematic_review because it has higher priority
    assert result.relations[0].evidence_context.study_design == "meta_analysis"
    assert result.relations[1].evidence_context is not None
    assert result.relations[1].evidence_context.study_design == "systematic_review"
    assert result.relations[2].evidence_context is not None
    assert result.relations[2].evidence_context.study_design == "randomized_controlled_trial"
    assert result.relations[3].evidence_context is not None
    assert result.relations[3].evidence_context.study_design == "randomized_controlled_trial"
    assert result.relations[4].evidence_context is not None
    assert result.relations[4].evidence_context.study_design == "randomized_controlled_trial"
    assert result.relations[5].evidence_context is not None
    assert result.relations[5].evidence_context.study_design == "randomized_controlled_trial"
    assert result.relations[6].evidence_context is not None
    assert result.relations[6].evidence_context.study_design == "meta_analysis"


def test_raise_internal_api_exception_uses_structured_app_exception():
    with pytest.raises(AppException) as exc_info:
        raise_internal_api_exception(
            message="Failed to extract from URL",
            context={"source_id": "source-123"},
        )

    assert exc_info.value.error_detail.code == ErrorCode.INTERNAL_SERVER_ERROR
    assert exc_info.value.error_detail.message == "Failed to extract from URL"
    assert exc_info.value.error_detail.context == {"source_id": "source-123"}


@pytest.mark.parametrize("null_like", ["null", "None", "N/A", "", "  not reported  "])
def test_validate_batch_extraction_treats_null_like_strings_as_missing(null_like):
    """Models sometimes emit the string "null" instead of JSON null for optional fields.

    Seen in production with gpt-5.4: finding_polarity="null" and study_design="null"
    made the whole batch response fail validation, losing the study's extraction.
    """
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "baduanjin",
                    "summary": "Baduanjin is a qigong exercise evaluated in the source.",
                    "category": "treatment",
                    "confidence": "high",
                    "text_span": "Baduanjin",
                },
                {
                    "slug": "fibromyalgia",
                    "summary": "Fibromyalgia is the condition studied in the source.",
                    "category": "disease",
                    "confidence": "high",
                    "text_span": "fibromyalgia",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "baduanjin", "role_type": "agent"},
                        {"entity_slug": "fibromyalgia", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "Baduanjin alleviates pain in fibromyalgia",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "finding_polarity": null_like,
                        "evidence_strength": null_like,
                        "study_design": null_like,
                        "sample_size": null_like,
                    },
                }
            ],
        }
    )

    context = result.relations[0].evidence_context
    assert context is not None
    assert context.finding_polarity is None
    assert context.evidence_strength is None
    assert context.study_design is None
    assert context.sample_size is None


def test_validate_batch_extraction_still_rejects_real_invalid_enum_values():
    """Only null-like strings are softened; a genuinely wrong value invalidates that relation."""
    result = validate_batch_extraction(
        {
            "entities": [
                {
                    "slug": "baduanjin",
                    "summary": "Baduanjin is a qigong exercise evaluated in the source.",
                    "category": "treatment",
                    "confidence": "high",
                    "text_span": "Baduanjin",
                },
            ],
            "relations": [
                {
                    "relation_type": "treats",
                    "roles": [
                        {"entity_slug": "baduanjin", "role_type": "agent"},
                        {"entity_slug": "baduanjin", "role_type": "target"},
                    ],
                    "confidence": "medium",
                    "text_span": "Baduanjin alleviates pain",
                    "evidence_context": {
                        "statement_kind": "finding",
                        "finding_polarity": "definitely-yes",
                    },
                }
            ],
        }
    )

    assert result.relations == []
    assert [entity.slug for entity in result.entities] == ["baduanjin"]


def test_unrecognised_study_design_is_recorded_as_unknown():
    from app.llm.schemas import _normalize_study_design

    assert _normalize_study_design("mendelian randomisation") == "unknown"
    assert _normalize_study_design("prospective observational study") == "cohort_study"
    assert _normalize_study_design("network meta-analysis") == "meta_analysis"


@pytest.mark.parametrize(
    ("wording", "design", "kept"),
    [
        ("observational_study", "unknown", "observational_study"),
        (" Mendelian randomisation ", "unknown", "Mendelian randomisation"),
        ("x" * 300, "unknown", "x" * 200),
        ("unknown", "unknown", None),
        ("Unknown", "unknown", None),
        ("null", None, None),
        (None, None, None),
        ("prospective observational study", "cohort_study", None),
        ("network meta-analysis", "meta_analysis", None),
        ("case_series", "case_series", None),
    ],
)
def test_unrecognised_study_design_wording_is_kept(wording, design, kept):
    from app.llm.schemas import ExtractedRelationEvidenceContext

    raw = {"statement_kind": "finding", "study_design": wording}
    context = ExtractedRelationEvidenceContext.model_validate(raw)

    assert context.study_design == design
    assert context.study_design_unrecognised == kept
    assert raw == {"statement_kind": "finding", "study_design": wording}
    # Staged data is parsed again at review time: the wording must survive.
    again = ExtractedRelationEvidenceContext.model_validate(context.model_dump())
    assert again == context


def test_treats_with_only_a_condition_treats_that_condition():
    from app.llm.schemas import _promote_outcome_to_missing_target

    relation = {"relation_type": "treats", "roles": [
        {"entity_slug": "duloxetine", "role_type": "agent"},
        {"entity_slug": "fibromyalgia", "role_type": "condition"},
    ]}
    _promote_outcome_to_missing_target(relation)
    assert relation["roles"][1]["role_type"] == "target"


@pytest.mark.parametrize("stated", ["low", "very low", "Very low", "very_low", "very-low"])
def test_a_low_certainty_rating_is_recorded_as_weak(stated):
    context = ExtractedRelationEvidenceContext.model_validate(
        {"statement_kind": "finding", "evidence_strength": stated}
    )

    assert context.evidence_strength == "weak"
