"""Regression checks on the archived evaluation, including negative controls."""

import json
from pathlib import Path

import pytest

from scripts.score_pain_tables import evaluate, score

DATA = Path(__file__).resolve().parent / "fixtures" / "alg09"


def test_reproduce_frozen_run():
    reports = json.loads((DATA / "observed.json").read_text(encoding="utf-8"))
    result = evaluate(DATA, reports)
    assert len(result["by_article"]) == 8
    assert result["total"] == {
        "eligible": 25,
        "exact": 5,
        "missed": 20,
        "held": 2,
        "wrong": 0,
        "unsupported": 0,
        "outside": 3,
    }
    assert result["post_baseline"]["eligible"] == 12
    assert result["post_baseline"]["exact"] == 1
    with pytest.raises(ValueError, match="Corpus"):
        evaluate(DATA, reports[:-1])


def test_coordinates_and_both_numbers_are_required():
    item = dict(
        pmcid="PMC999",
        table="T3",
        row="2",
        column="3",
        sd_column="3",
        qualification="table",
        mean="4.25",
        sd="1.00",
        visit="baseline",
    )
    cell = dict(row=2, column=3, status="candidate", value="4.25", spread="1.001")
    report = dict(identifiers={"pmcid": "PMC999"}, tables=[dict(id="T3", cells=[cell])])
    assert score([report], [item])["total"]["wrong"] == 1
    cell["spread"] = "1"
    assert score([report], [item])["total"]["exact"] == 1
    cell["column"] = 4
    counts = score([report], [item])["total"]
    assert counts["missed"] == counts["unsupported"] == 1
    with pytest.raises(ValueError, match="Duplicate"):
        score([report], [item, item])
