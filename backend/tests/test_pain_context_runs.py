"""Preserve negative results, including the unchanged holdout failure."""

import json
from pathlib import Path

import pytest

from scripts.score_pain_tables import evaluate

DATA = Path(__file__).resolve().parent / "fixtures" / "alg11"


@pytest.mark.parametrize(
    "folder,reader,total,exact,unsupported,held",
    [
        (DATA, "baseline", 16, 6, 0, 10),
        (DATA, "observed", 16, 0, 0, 16),
        (DATA / "retest", "baseline", 26, 6, 17, 0),
        (DATA / "retest", "rules", 26, 4, 17, 2),
        (DATA / "retest", "observed", 26, 4, 17, 2),
    ],
)
def test_archived_scores(folder, reader, total, exact, unsupported, held):
    reports = json.loads((folder / (reader + ".json")).read_text(encoding="utf-8"))
    results = evaluate(folder, reports)
    counts = results["total"]
    assert (counts["eligible"], counts["exact"], counts["unsupported"], counts["held"]) == (
        total,
        exact,
        unsupported,
        held,
    )
    if reader != "baseline":
        assert all(
            not c["comparison_allowed"] for r in reports for t in r["tables"] for c in t["cells"]
        )
    if folder != DATA:
        assert results["post_baseline"]["eligible"] == 14
        assert results["post_baseline"]["exact"] == 0


def test_rejected_proposals_are_never_silently_repaired():
    originals, accepted = [
        json.loads((DATA / "retest" / name).read_text(encoding="utf-8"))
        for name in ("proposals.json", "accepted.json")
    ]
    assert len(originals) == len(accepted) == 2
    rejected = []
    for before, after in zip(originals, accepted, strict=True):
        assert {k: v for k, v in before.items() if k != "evidence"} == {
            k: v for k, v in after.items() if k != "evidence"
        }
        assert all(e in before["evidence"] for e in after["evidence"])
        rejected.extend(e["field"] for e in before["evidence"] if e not in after["evidence"])
    assert rejected == ["arm"] * 4
