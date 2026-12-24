"""Structural safeguards in the opt-in grouping audit."""

from hashlib import sha256

import pytest

from scripts.audit_pain_context import Proposal, audit
from scripts.pain_groups import classify, visit_label


def table(key, caption, headers, rows):
    return f"""<table-wrap id="{key}"><caption>{caption}</caption><table>
    <thead><tr>{"".join(f"<th>{h}</th>" for h in headers)}</tr></thead>
    <tbody>{"".join("<tr>" + "".join(f"<td>{x}</td>" for x in row) + "</tr>" for row in rows)}</tbody>
    </table><table-wrap-foot><p>ROM = range of motion</p><p>All values are mean ± SD</p></table-wrap-foot></table-wrap>"""


def article(body):
    return f"""<article><front><article-meta><article-id pub-id-type="pmcid">PMC99</article-id>
    </article-meta></front><body>{body}</body></article>""".encode()


def test_overlap_and_repeated_occurrences():
    arm = ["A plus X, n=4", "A plus Y, n=6", "B plus X, n=3", "B plus Y, n=7"]
    src = article(
        table(
            "a",
            "Baseline characteristics of randomized participants",
            ["Score", *arm, "All randomized, n=20"],
            [["Pain VAS", *["1 ± 2"] * 5]],
        )
        + table(
            "b",
            "Visits",
            ["Week", *arm],
            [
                ["Pain VAS", "", "", "", ""],
                ["0", *["1 ± 2"] * 4],
                ["2", *["3 ± 2"] * 4],
                ["Function", "", "", "", ""],
                ["3", *["4 ± 2"] * 4],
            ],
        )
        + table(
            "c",
            "Main effects",
            ["Measure", "A, n=10", "B, n=11"],
            [["Pain VAS", "", ""], ["2 weeks", "3 ± 2", "3 ± 2"]],
        )
    )
    a, b, c = audit(src, [], grouped=True)["tables"]
    assert a["cells"][-1]["analysis"]["kind"] == "cohort"
    assert a["cells"][-1]["status"] == "held"
    assert len(b["cells"]) == 8
    assert b["cells"][0]["possible_repeat_of"] == ["a", 2, 2]
    assert b["cells"][-1]["analysis"]["visit"] == "week 2"
    assert b["cells"][-1]["status"] == "candidate"
    assert c["cells"][0]["analysis"]["members"] == ["A plus X", "A plus Y"]
    assert not c["cells"][1]["analysis"]["members"]
    assert all(x["status"] == "held" and not x["independent_count_allowed"] for x in c["cells"])


@pytest.mark.parametrize(
    "caption,expected",
    [
        ("Per-protocol analysis", "subset"),
        ("Analysis in responders", "subset"),
        ("Results for pooled groups", "pooled"),
        ("Main treatment effects", "marginal"),
        ("Grouped visits", "unresolved"),
    ],
)
def test_unrecognized_or_subset(caption, expected):
    cell = dict(stub="Pain VAS / Before", header="A, n=11")
    assert classify(cell, caption, {"A": 12}, set())["kind"] == expected
    assert visit_label(cell, "Baseline characteristics") == "baseline"
    assert visit_label(dict(cell, header="Week 4"), "") is None


@pytest.mark.parametrize(
    "quote,ok",
    [
        ("pain intensity at a 3-week period measured using a 10 cm VAS", True),
        ("pain severity at 2 days measured with VAS", True),
        ("pain intensity was not measured with VAS", False),
        ("pain and stiffness measured using VAS", False),
    ],
)
def test_mixed_table_and_span_log(quote, ok):
    src = article(
        f"<p>{quote}</p><p>Standard group</p>"
        + table(
            "t",
            "Before and after intervention and changes between groups",
            ["Score", "Standard group, n=12", "Sham Standard group, n=10"],
            [
                ["VAS", "", ""],
                ["Before", "2 ± 1", "3 ± 1"],
                ["After", "1 ± 1", "2 ± 1"],
                ["VAS mean change", "1 ± 2", "1 ± 3"],
            ],
        )
    )
    proposal = Proposal(
        pmcid="PMC99",
        sha256=sha256(src).hexdigest(),
        table="t",
        evidence=[
            dict(
                field="outcome", quote=quote, token="VAS", label="pain", location="p1", axis="stub"
            ),
            dict(
                field="arm",
                quote="Standard group",
                token="Standard group",
                label="Standard group",
                location="p2",
                axis="header",
            ),
        ],
    )
    report = audit(src, [proposal], grouped=True)
    cells = report["tables"][0]["cells"]
    assert len(cells) == 4
    assert len(report["tables"][0]["excluded"]) == 2
    assert all(not c["comparison_allowed"] for c in cells)
    assert all((c["status"] == "candidate") == ok for c in cells)
    assert all(s["field"] != "arm" for s in cells[1]["sources"])
    if not ok:
        assert report["rejected"][0]["evidence"]["quote"] == quote
        assert report["rejected"][0]["reason"]


def test_rejected_mapping_holds_the_table_and_preserves_original_span():
    src = article(
        "<p>Standard group</p>"
        + table(
            "t",
            "Baseline data",
            ["Score", "New group, n=4", "Other group, n=3"],
            [["Pain VAS", "1 ± 1", "2 ± 1"]],
        )
    )
    proposal = Proposal(
        pmcid="PMC99",
        sha256=sha256(src).hexdigest(),
        table="t",
        evidence=[
            dict(
                field="arm",
                quote="Standard group",
                token="Standard group",
                label="Standard group",
                location="p1",
                axis="header",
            )
        ],
    )
    report = audit(src, [proposal], grouped=True)
    assert report["rejected"][0]["reason"] == "No matching measurement axis"
    assert all(x["status"] == "held" for x in report["tables"][0]["cells"])
