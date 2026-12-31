"""Consolidation of a complete extraction: one claim, one encoding, counted once.

Cases mirror failure modes measured on real fibromyalgia meta-analysis abstracts.
"""
import pytest

from app.llm.schemas import BatchExtractionResponse
from app.services.extraction_canonicalizer import (
    ExtractionCanonicalizer,
    claim_key,
    claim_key_from_data,
)

SOURCE = (
    "Fibromyalgia (FM) is a chronic pain condition. We pooled eight RCTs in patients with "
    "fibromyalgia. Compared to placebo, SSRIs significantly reduced pain and improved "
    "depression and quality of life."
)


def _entity(slug, category, text_span):
    return {"slug": slug, "summary": None, "category": category, "confidence": "high", "text_span": text_span}


def _relation(relation_type, roles, span="Compared to placebo, SSRIs significantly reduced pain", polarity="supports"):
    return {
        "relation_type": relation_type,
        "roles": [{"role_type": r, "entity_slug": s} for r, s in roles],
        "confidence": "high",
        "text_span": span,
        "evidence_context": {"statement_kind": "finding", "finding_polarity": polarity},
    }


ENTITIES = [
    _entity("fibromyalgia", "disease", "Fibromyalgia (FM)"),
    _entity("fms-patients", "population", "FMS patients"),
    _entity("elderly-patients-with-fibromyalgia", "population", "elderly patients with fibromyalgia"),
    _entity("ssris", "drug", "SSRIs"),
    _entity("placebo", "other", "placebo"),
    _entity("pain", "symptom", "pain"),
    _entity("depression", "symptom", "depression"),
    _entity("quality-of-life", "outcome", "quality of life"),
]


def _finalize(relations, entities=ENTITIES):
    response = BatchExtractionResponse.model_validate({"entities": entities, "relations": relations})
    return ExtractionCanonicalizer().finalize(response, source_text=SOURCE)


def _roles(relation):
    return sorted((role.role_type, role.entity_slug) for role in relation.roles)


def test_patient_wrappers_and_acronyms_resolve_to_the_disease():
    result = _finalize([
        _relation("treats", [("agent", "ssris"), ("target", "pain"), ("population", "fms-patients")]),
    ])
    assert _roles(result.relations[0]) == [("agent", "ssris"), ("condition", "fibromyalgia"), ("target", "pain")]
    assert "fms-patients" not in {entity.slug for entity in result.entities}


def test_population_qualifiers_are_kept_in_scope():
    result = _finalize([
        _relation("treats", [("agent", "ssris"), ("target", "pain"),
                             ("population", "elderly-patients-with-fibromyalgia")]),
    ])
    relation = result.relations[0]
    assert ("condition", "fibromyalgia") in _roles(relation)
    assert relation.scope == {"population": "elderly patients with fibromyalgia"}


def test_disease_given_as_population_becomes_condition():
    result = _finalize([
        _relation("treats", [("agent", "ssris"), ("target", "pain"), ("population", "fibromyalgia")]),
    ])
    assert ("condition", "fibromyalgia") in _roles(result.relations[0])


def test_several_targets_are_split_into_one_claim_each():
    result = _finalize([
        _relation("treats", [("agent", "ssris"), ("target", "pain"), ("target", "depression"),
                             ("target", "quality-of-life"), ("control_group", "placebo")]),
    ])
    assert sorted(next(r.entity_slug for r in rel.roles if r.role_type == "target") for rel in result.relations) == [
        "depression", "pain", "quality-of-life",
    ]
    assert all(("control_group", "placebo") in _roles(rel) for rel in result.relations)


def test_condition_equal_to_target_is_dropped():
    result = _finalize([
        _relation("treats", [("agent", "ssris"), ("target", "fibromyalgia"), ("condition", "fibromyalgia")]),
    ])
    assert _roles(result.relations[0]) == [("agent", "ssris"), ("target", "fibromyalgia")]


def test_same_claim_worded_twice_is_kept_once():
    result = _finalize([
        _relation("treats", [("agent", "ssris"), ("target", "pain"), ("population", "fms-patients")]),
        _relation("treats", [("agent", "ssris"), ("target", "pain"), ("population", "fibromyalgia")],
                  span="SSRIs significantly reduced pain"),
    ])
    assert len(result.relations) == 1


def test_different_polarity_is_a_different_claim():
    result = _finalize([
        _relation("treats", [("agent", "ssris"), ("target", "pain")]),
        _relation("treats", [("agent", "ssris"), ("target", "pain")], polarity="neutral"),
    ])
    assert len(result.relations) == 2


def test_unrelated_population_is_left_alone():
    entities = ENTITIES + [_entity("older-adults", "population", "older adults")]
    result = _finalize(
        [_relation("treats", [("agent", "ssris"), ("target", "pain"), ("population", "older-adults")])],
        entities=entities,
    )
    assert ("population", "older-adults") in _roles(result.relations[0])


def test_finalize_is_idempotent():
    first = _finalize([
        _relation("treats", [("agent", "ssris"), ("target", "pain"), ("target", "depression"),
                             ("population", "fms-patients")]),
    ])
    second = ExtractionCanonicalizer().finalize(first, source_text=SOURCE)
    assert [claim_key(r) for r in second.relations] == [claim_key(r) for r in first.relations]


def test_claim_key_from_stored_json_matches_model():
    relation_data = _relation("treats", [("agent", "ssris"), ("target", "pain")])
    relation_data["scope"] = {"timeframe": "12 weeks", "subgroup.target.location": "lumbar"}
    result = _finalize([relation_data])
    relation = result.relations[0]
    assert claim_key_from_data(relation.model_dump(mode="json")) == claim_key(relation)


def test_distinct_analyses_are_preserved_for_the_same_roles_and_polarity():
    relation = _relation("treats", [("agent", "ssris"), ("target", "pain")])
    baseline_scope = {"timeframe": "4 weeks", "comparator": "Placebo", "population": "adults"}
    result = _finalize([
        {**relation, "scope": baseline_scope},
        {**relation, "scope": {**baseline_scope, "timeframe": "12 weeks"}},
        {**relation, "scope": {**baseline_scope, "comparator": "usual care"}},
        {**relation, "scope": {**baseline_scope, "population": "older adults"}},
        {**relation, "scope": {
            **baseline_scope, "comparator": " placebo ", "limitations": "Small sample",
        }},
    ])
    assert len(result.relations) == 4


def test_symptom_reduction_by_an_intervention_is_treats():
    result = _finalize([
        _relation("decreases_risk", [("agent", "ssris"), ("target", "pain")],
                  span="SSRIs significantly reduced pain"),
    ])
    assert result.relations[0].relation_type == "treats"


@pytest.mark.parametrize("span", [
    "Constipation was significantly less frequent with tapentadol than with oxycodone",
    "Constipation occurred less commonly with tapentadol than with oxycodone",
    "Fewer patients reported constipation with tapentadol than with oxycodone",
    "Tapentadol reduced adverse events such as constipation compared with oxycodone",
])
def test_a_harm_less_frequent_than_with_the_comparator_is_not_a_treatment_claim(span):
    result = _finalize([
        _relation("decreases_risk", [("agent", "tapentadol"), ("target", "constipation")], span=span),
    ])
    assert result.relations[0].relation_type == "decreases_risk"


def test_less_frequent_attacks_remain_a_treatment_claim():
    result = _finalize([
        _relation("decreases_risk", [("agent", "topiramate"), ("target", "migraine")],
                  span="Migraine attacks were less frequent with topiramate than with placebo"),
    ])
    assert result.relations[0].relation_type == "treats"


def test_risk_reduction_stays_decreases_risk():
    result = _finalize([
        _relation("decreases_risk", [("agent", "ssris"), ("target", "depression")],
                  span="SSRIs lowered the risk of depression relapse"),
    ])
    assert result.relations[0].relation_type == "decreases_risk"
