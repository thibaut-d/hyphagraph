"""Reproduce the two locked scores and inspect the output before filtering."""

import csv
import json
from decimal import Decimal
from pathlib import Path

import pytest

from scripts.score_pain_groups import dimensions

D = Path(__file__).parent / "fixtures" / "alg13"


def read(name):
    return json.loads((D / (name + ".json")).read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    "file,exact,located,group,visit,labels,both",
    [
        ("baseline", 0, 16, 2, 11, 8, 5),
        ("observed", 3, 20, 3, 15, 14, 11),
    ],
)
def test_unseen_articles(file, exact, located, group, visit, labels, both):
    reports = read(file)
    score = dimensions(D, reports)
    assert len(score["by_article"]) == 12
    assert sum(a["eligible"] > 0 for a in score["by_article"].values()) == 5
    assert score["total"]["exact"] == exact and score["total"]["eligible"] == 30
    assert score["total"]["unsupported"] == score["total"]["wrong"] == 0
    assert score["post_baseline"]["eligible"] == 11 and score["post_baseline"]["exact"] == 0
    assert score["dimensions"] == dict(
        eligible=30, group=group, visit=visit, both=exact, exact_with_both=exact
    )
    # Diagnostic only. Raw labels and pairs may match even when the reader
    # declines to classify the population or propose an interpretation.
    cells = {
        (r["identifiers"]["pmcid"], t["id"], c["row"], c["column"]): c
        for r in reports
        for t in r["tables"]
        for c in t["cells"]
    }
    assert all(
        not c["comparison_allowed"] and not c["independent_count_allowed"] for c in cells.values()
    )
    hits = names = joint = 0
    with (D / "reference.csv").open(encoding="utf-8", newline="") as stream:
        for a in csv.DictReader(stream):
            c = cells.get((a["pmcid"], a["table"], int(a["row"]), int(a["column"])))
            if c is None:
                continue
            assert Decimal(c["value"]) == Decimal(a["mean"])
            assert Decimal(c["spread"]) == Decimal(a["sd"])
            assert c["sd_column"] == int(a["sd_column"])
            hits += 1
            same = c["analysis"]["label"] == a["arm"]
            names += same
            joint += same and c["analysis"]["visit"] == a["visit"]
    assert (hits, names, joint) == (located, labels, both)


def test_all_requested_positions_accounted_for():
    for m, r in zip(read("maps"), read("observed"), strict=True):
        assert (m["sha256"], m["pmcid"]) == (r["sha256"], r["identifiers"]["pmcid"])
        expected = {
            (b["table"], row, col) for b in m["blocks"] for row in b["rows"] for col in b["columns"]
        }
        seen = {(t["id"], c["row"], c["column"]) for t in r["tables"] for c in t["cells"]}
        rejected = {(x["table"], x["row"], x["column"]) for x in r["rejected"] if x["reason"]}
        assert seen.isdisjoint(rejected) and expected == seen | rejected


def test_jun_preserves_aliases_and_time_conflicts():
    report = read("jun_review")
    assert report["sha256"] == read("jun_map")[0]["sha256"]
    cells = [c for t in report["tables"] for c in t["cells"]]
    assert len(cells) == 12
    assert all(c["status"] == "candidate" and not c["comparison_allowed"] for c in cells)
    flagged = [c for c in cells if "possible_visit_conflict" in c]
    assert len(flagged) == 4
    assert {c["analysis"]["visit"] for c in flagged} == {"baseline", "week 1"}
    assert len({c["raw_group"] for c in flagged}) == 4
