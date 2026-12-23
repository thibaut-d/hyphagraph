"""Known field changes on synthetic data. No provider, live receipt or human score."""

from app.schemas.workbench import Draft
from scripts.kw11_checks import observations
from scripts.kw11_sources import _domain
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_contracts import revision, sample


def test_option_support_is_not_exclusivity(referral: Draft) -> None:
    raw = referral.model_dump(mode="json")
    root, letter, form = raw["assertions"]
    checks = observations("has.pdf", referral)
    assert checks["no_added_exclusivity"] and checks["document_bindings"]
    root["choices"]["exclusivity_anchor_id"] = root["anchor_ids"][1]
    letter["applies_to"], form["applies_to"] = form["applies_to"], letter["applies_to"]
    checks = observations("has.pdf", Draft.model_validate(raw))
    assert checks["permission"] and checks["alternatives"]
    assert not checks["no_added_exclusivity"] and not checks["document_bindings"]


def test_table_study_count_is_not_the_narrative_count() -> None:
    name = "araya.xml"
    passage = "Simulated comparison"
    data = {
        **revision("row", passage),
        "kind": "finding",
        "predicate": "h:mean_difference",
        "roles": [
            {"role": "h:intervention", "concept": "h:acupuncture"},
            {"role": "h:comparator", "concept": "h:sham_or_placebo"},
        ],
        "outcome": "h:pain",
        "unit": "unit:cm",
        "direction": "supports",
        "anchor_ids": ["kw11:araya.xml:0"],
        "qualifiers": [
            *[
                {"kind": "quantity", "dimension": "h:" + dim, "unit": "unit:cm", "value": value}
                for dim, value in (
                    ("estimate", "-1.13"),
                    ("lower95", "-2.09"),
                    ("upper95", "-0.17"),
                )
            ],
            {"kind": "quantity", "dimension": "h:studies", "unit": "unit:count", "value": 9},
            {"kind": "category", "dimension": "h:time", "concept": "h:overall"},
            {"kind": "category", "dimension": "h:certainty", "concept": "h:very_low"},
        ],
    }
    raw = sample(_domain(False), [data], (passage,)).model_dump(mode="json")
    raw["anchors"][0]["id"] = "kw11:araya.xml:0"
    assert all(observations(name, Draft.model_validate(raw)).values())
    axes = raw["assertions"][0]["qualifiers"]
    axes[3]["value"] = 8
    axes[2]["value"] = "0.17"
    checks = observations(name, Draft.model_validate(raw))
    assert {key for key, ok in checks.items() if not ok} == {"studies", "interval"}
