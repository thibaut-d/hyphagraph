"""Archived selectors, numeric scores and the separate range review."""

import json
from pathlib import Path

import pytest

from scripts.map_pain_tables import packet
from scripts.review_pain_statistics import diagnostic, review_ranges

D = Path(__file__).parent / "fixtures" / "alg14"


def read(name):
    return json.loads((D / (name + ".json")).read_text(encoding="utf-8"))


def test_replay_preserves_interval_and_error_conflicts():
    reports = read("development")
    scores = diagnostic(D.parent / "alg13", reports)
    assert scores["strict"]["exact_with_both"] == 30
    assert scores["post_baseline"]["exact"] == 11
    cells = [c for r in reports for t in r["tables"] for c in t["cells"]]
    intervals = [c["interval"] for c in cells if c["interval"]]
    assert len(intervals) == 10 and {i["level"] for i in intervals} == {"95"}
    conflicts = [c for c in cells if "conflicting SE and SD" in c["flags"]]
    assert len(conflicts) == 12 and all(c["status"] == "held" for c in conflicts)


@pytest.mark.parametrize(
    "filename,maps,pairs,labels,held",
    [("baseline", "automatic", 26, 26, 4), ("observed", "maps", 72, 58, 50)],
)
def test_locked_runs(filename, maps, pairs, labels, held):
    reports = read(filename)
    scores = diagnostic(D, reports)
    assert len(reports) == 16
    assert sum(a["eligible"] > 0 for a in scores["by_article"].values()) == 10
    assert scores["diagnostic"]["pair"] == pairs
    assert scores["diagnostic"]["group_label"] == labels
    assert scores["diagnostic"]["eligible_held"] == held
    assert scores["strict"]["eligible"] == 109 and scores["strict"]["exact_with_both"] == 22
    assert scores["post_baseline"]["exact"] == 19
    assert scores["totals"]["wrong"] == scores["totals"]["unsupported"] == 0
    for m, r in zip(read(maps), reports, strict=True):
        assert (m["sha256"], m["pmcid"]) == (r["sha256"], r["identifiers"]["pmcid"])
        assert [x for t in r["tables"] for x in t["maps"]] == [
            dict({"section": None}, **b) for b in m["blocks"]
        ]
        for table in r["tables"]:
            for c in table["cells"]:
                assert not c["comparison_allowed"] and not c["independent_count_allowed"]
    (alert,) = read("range_review")
    target = next(r for r in reports if r["sha256"] == alert["sha256"])
    assert len(alert["definitions"]) == 3
    assert len(alert["review_required"]) == 16
    assert sum(bool(a["outside"]) for a in alert["review_required"]) == 3
    assert {(a["table"], a["row"], a["column"]) for a in alert["review_required"]} == {
        (t["id"], c["row"], c["column"])
        for t in target["tables"]
        for c in t["cells"]
        if c["status"] == "candidate"
    }


def test_range_alert_is_advisory_and_source_bound():
    source = b"""<article><front><article-meta><article-id pub-id-type="pmcid">PMC99</article-id>
    </article-meta></front><body><p>Pain VAS (range, 0-10).</p>
    <p>Pain VAS on a scale of 1 to 10.</p></body></article>"""
    p = packet(source)
    c = dict(scale="VAS", row=1, column=2, value="0.9", status="candidate")
    report = dict(
        identifiers={"pmcid": "PMC99"}, sha256=p["sha256"], tables=[dict(id="T", cells=[c])]
    )
    (alert,) = review_ranges(report, source)
    assert alert["review_required"][0]["outside"] == [[1, 10]]
    assert c["status"] == "candidate"
    with pytest.raises(ValueError, match="revision"):
        review_ranges(report, source + b" ")
