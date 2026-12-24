"""Replay the two blind runs. A held pair never counts as a numeric candidate."""

import csv
import json
from decimal import Decimal
from pathlib import Path

import pytest

from scripts.score_pain_tables import evaluate

DATA = Path(__file__).resolve().parent / "fixtures" / "alg10"


@pytest.mark.parametrize(
    "folder,filename,total,exact,held,followup",
    [
        (DATA, "baseline.json", 27, 10, 0, 0),
        (DATA, "observed.json", 27, 8, 0, 0),
        (DATA / "retest", "baseline.json", 20, 12, 2, 9),
        (DATA / "retest", "observed.json", 20, 12, 10, 9),
    ],
)
def test_locked_runs(folder, filename, total, exact, held, followup):
    reports = json.loads((folder / filename).read_text(encoding="utf-8"))
    results = evaluate(folder, reports)
    counts = results["total"]
    assert (counts["eligible"], counts["exact"], counts["held"]) == (total, exact, held)
    assert counts["wrong"] == counts["unsupported"] == 0
    assert results["post_baseline"]["exact"] == followup
    assert all(
        c.get("context_required")
        for r in reports
        for t in r["tables"]
        for c in t["cells"]
        if filename == "observed.json"
    )


def test_review_queue_preserves_both_numbers_without_assigning_pain_to_general_health():
    folder = DATA / "retest"
    reports = json.loads((folder / "observed.json").read_text(encoding="utf-8"))
    with (folder / "reference.csv").open(encoding="utf-8") as file:
        expected = {
            (r["pmcid"], r["table"], int(r["row"]), int(r["column"]), int(r["sd_column"])): (
                Decimal(r["mean"]),
                Decimal(r["sd"]),
            )
            for r in csv.DictReader(file)
        }
    verified = 0
    outside = []
    for report in reports:
        for table in report["tables"]:
            for c in table["cells"]:
                if c["status"] != "held":
                    continue
                address = (
                    report["identifiers"]["pmcid"],
                    table["id"],
                    c["row"],
                    c["column"],
                    c["sd_column"],
                )
                if address not in expected:
                    outside.append(c["stub"])
                    continue
                assert (Decimal(c["value"]), Decimal(c["spread"])) == expected[address]
                verified += 1
    assert verified == 8
    assert outside == ["EQ-VAS", "EQ-VAS"]
