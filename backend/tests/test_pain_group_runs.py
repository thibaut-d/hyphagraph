"""Lock both the shoulder replay and the new experiment's failure."""

import json
from collections import Counter
from pathlib import Path

import pytest

from scripts.score_pain_groups import dimensions
from scripts.score_pain_tables import evaluate

D = Path(__file__).parent / "fixtures" / "alg12"


def read(name):
    return json.loads((D / name).read_text(encoding="utf-8"))


def test_replay_does_not_count_overlapping_populations():
    reports = read("development.json")
    result = evaluate(D.parent / "alg11" / "retest", reports)
    assert result["total"]["exact"] == 26
    assert result["total"]["unsupported"] == 0
    assert result["post_baseline"]["exact"] == 14
    cells = [c for r in reports for t in r["tables"] for c in t["cells"]]
    held = [c["analysis"] for c in cells if c["status"] == "held"]
    assert Counter(g["kind"] for g in held) == {"cohort": 1, "marginal": 16}
    assert all(len(g["members"]) == (4 if g["kind"] == "cohort" else 2) for g in held)
    assert sum("possible_repeat_of" in c for c in cells) == 6
    assert all(not c["independent_count_allowed"] and not c["comparison_allowed"] for c in cells)


@pytest.mark.parametrize("filename", ["baseline.json", "observed.json"])
def test_locked_knee_run(filename):
    reports = read(filename)
    result = dimensions(D, reports)
    assert len(result["by_article"]) == 4
    assert result["total"] == dict(
        eligible=12, exact=0, held=2, missed=10, wrong=0, unsupported=0, outside=0
    )
    if filename == "observed.json":
        assert result["dimensions"] == dict(
            eligible=12, group=0, visit=2, both=0, exact_with_both=0
        )


def test_scoring_locations_and_dimensions_separately():
    reports = read("observed.json")
    cell = next(c for r in reports for t in r["tables"] for c in t["cells"])
    cell["analysis"].update(kind="reported_group", label="Experiment group")
    result = dimensions(D, reports)["dimensions"]
    assert result["both"] == 1 and result["exact_with_both"] == 0
    cell["status"] = "candidate"
    assert dimensions(D, reports)["dimensions"]["exact_with_both"] == 1
    cell["analysis"]["visit"] = "week 1"
    result = dimensions(D, reports)
    assert result["total"]["exact"] == 1
    assert result["dimensions"]["exact_with_both"] == 0
