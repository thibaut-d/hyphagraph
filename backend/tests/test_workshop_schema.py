"""The dossier a person carries in a file: what is accepted, what is refused."""
import pytest
from pydantic import ValidationError
from workshop_cases import pool_dossier, study

from app.schemas.workshop import Dossier


def refused(dossier: dict, match: str) -> None:
    with pytest.raises(ValidationError, match=match):
        Dossier.model_validate(dossier)


def test_reference_case_is_accepted():
    dossier = Dossier.model_validate(pool_dossier())
    assert Dossier.model_validate_json(dossier.model_dump_json()) == dossier


def test_title_and_type_are_kept_and_may_be_missing_from_an_older_file():
    dossier = pool_dossier()
    assert Dossier.model_validate(dossier).studies[0].title == ""
    study(dossier, "lund-2008").update(title="Aquatic exercise", study_design="trial")
    kept = next(s for s in Dossier.model_validate(dossier).studies if s.key == "lund-2008")
    assert (kept.title, kept.study_design) == ("Aquatic exercise", "trial")


def test_excluded_study_needs_a_reason():
    dossier = pool_dossier()
    study(dossier, "lund-2008").update(decision="excluded", reason="  ")
    refused(dossier, "reason")


def test_keys_are_unique():
    dossier = pool_dossier()
    dossier["studies"].append(study(pool_dossier(), "lund-2008"))
    refused(dossier, "same key")


@pytest.mark.parametrize("other", ["unknown", "lund-2008"])
def test_same_trial_must_point_to_another_study(other):
    dossier = pool_dossier()
    study(dossier, "lund-2008")["same_trial_as"] = other
    refused(dossier, "another study")


def test_removed_must_name_included_studies():
    dossier = pool_dossier()
    dossier["removed"] = ["unknown"]
    refused(dossier, "included")
    dossier["removed"] = ["lund-2008"]
    Dossier.model_validate(dossier)
    study(dossier, "lund-2008")["decision"] = "pending"
    refused(dossier, "included")


@pytest.mark.parametrize("value", ["12", True, float("nan"), float("inf"), 1e12])
def test_number_is_never_coerced(value):
    dossier = pool_dossier()
    study(dossier, "lund-2008")["figures"]["intervention"]["mean"] = value
    refused(dossier, "mean")


@pytest.mark.parametrize("field,value", [("spread", -1), ("size", 0), ("size", 12.5), ("size", "12"), ("size", True)])
def test_impossible_spread_or_size_is_refused(field, value):
    dossier = pool_dossier()
    study(dossier, "lund-2008")["figures"]["comparator"][field] = value
    refused(dossier, field)


def test_empty_boxes_are_accepted():
    dossier = pool_dossier()
    figures = study(dossier, "lund-2008")["figures"]
    figures["intervention"] = {"mean": None, "spread": None, "size": None}
    figures["start"] = None
    study(dossier, "assar-2020")["figures"] = None
    Dossier.model_validate(dossier)


def test_unknown_field_or_version_is_refused():
    refused({**pool_dossier(), "extra": 1}, "extra")
    refused({**pool_dossier(), "version": 2}, "version")


def test_limit_is_200_studies():
    dossier = pool_dossier()
    model = dossier["studies"][0]
    dossier["studies"] = [{**model, "key": f"s{i}"} for i in range(200)]
    Dossier.model_validate(dossier)
    dossier["studies"].append({**model, "key": "one-more"})
    refused(dossier, "studies")


@pytest.mark.parametrize("value", ["no", "false", 0, 1])
def test_adjusted_is_never_coerced(value):
    dossier = pool_dossier()
    study(dossier, "lund-2008")["figures"]["adjusted"] = value
    refused(dossier, "adjusted")


@pytest.mark.parametrize("day", [1700006400, "1700006400", "2026-12-31T00:00:00", "31/12/2026", "2026-02-30"])
def test_day_is_a_plain_date(day):
    dossier = pool_dossier()
    dossier["searches"] = [{"database": "PubMed", "query": "", "day": day, "results": None}]
    refused(dossier, "day")
    dossier["searches"][0]["day"] = "2026-12-31"
    accepted = Dossier.model_validate(dossier)
    assert Dossier.model_validate(accepted.model_dump()) == accepted
