"""ALG-14 scope, statement conflicts and the two selection paths."""

import pytest

from scripts import pain_statistics as stats
from scripts.map_pain_tables import Layout, apply_layout, packet
from scripts.select_pain_maps import select


def source(heading="Mean±SD (95% CI)", value="30.67±18.50 (11.252, 50.082)", note=""):
    return f"""<article><front><article-meta><article-id pub-id-type="pmcid">PMC99</article-id>
    </article-meta></front><body><p>Pain measured using the VAS.</p>
    <table-wrap id="t"><caption>Pain VAS (mm)</caption>
    <table><thead><tr><th>Visit</th><th>A(N=18)</th><th>Sham (n=17)</th></tr>
    <tr><th>Visit</th><th>{heading}</th><th>{heading}</th></tr></thead>
    <tbody><tr><td>Week 4</td><td>{value}</td><td>{value}</td></tr></tbody></table>
    <table-wrap-foot>{note}</table-wrap-foot></table-wrap></body></article>""".encode()


def read(src):
    p = packet(src)
    m = Layout(
        pmcid=p["pmcid"],
        sha256=p["sha256"],
        blocks=[
            dict(
                table="t",
                rows=[3],
                columns=[2, 3],
                group="column:1",
                visit="row:1",
                scale="VAS",
                location="p1",
                quote="Pain measured using the VAS",
            )
        ],
    )
    return apply_layout(src, m, scoped=True)


def test_same_validation_on_automatic_and_manual_positions():
    src = source()
    prepared = packet(src)
    automatic = apply_layout(src, select(prepared), scoped=True)
    actual = automatic["tables"][0]["cells"]
    expected = read(src)["tables"][0]["cells"]
    assert len(actual) == len(expected) == 2
    for a, b in zip(actual, expected, strict=True):
        assert a["status"] == b["status"] == "candidate"
        assert (
            a["interval"]
            == b["interval"]
            == dict(mean="30.67", sd="18.50", lower="11.252", upper="50.082", level="95")
        )
        assert a["units"] == ["mm"] and not a["comparison_allowed"]
    assert actual[0]["analysis"] == dict(visit="week 4", kind="reported_group", label="A", n=18)


@pytest.mark.parametrize(
    "heading,value",
    [
        ("Mean ± SD", "4±2 (2,6)"),
        ("Difference (95% CI)", "4±2 (2,6)"),
        ("Mean±SD (95% CI)", "4±2 (6,2)"),
        ("Mean±SD (95% CI)", "4±2 (5,6)"),
        ("Mean±SD (95% CI)", "4±2 (2,6) 3±1"),
        ("Mean±SD (95% CI)", "4±2 (2,6) p=.02"),
        ("Mean±SD (0% CI)", "4±2 (2,6)"),
        ("Mean±SD (95% CI)", "4±-2 (2,6)"),
    ],
)
def test_unrecognized_or_inconsistent_intervals(heading, value):
    report = read(source(heading, value))
    assert not report["tables"][0]["cells"]
    assert len(report["rejected"]) == 2 and all(r["reason"] for r in report["rejected"])


def test_scoped_statistical_statements():
    assert (
        stats.dispersion("Time mean(SE)", "", "Values are mean ± SD", "", None)
        == "conflicting SE and SD"
    )
    assert stats.dispersion("Mean (SD)", "", "Comparison CI", "", None) == "local SD"
    assert stats.dispersion("Mean (SD)", "", "", "Median (IQR)", None) == "ambiguous local summary"
    assert stats.dispersion("VAS", "", "", "", None) == "missing SD definition"
    assert (
        stats.dispersion("VAS", "", "Mean ± SD or median (IQR)", "", None)
        == "ambiguous table summary"
    )
    assert (
        stats.dispersion("VAS", "", "Values expressed as means ± standard deviations", "", None)
        == "table SD"
    )
    assert stats.section_summary([["", "Mean±SD"], ["Age", "4±2"], ["VAS", "3±1"]], 0, 2, 1) == (
        1,
        "Mean±SD",
    )
    assert not stats.section_summary([["", "Mean±SD"], ["Next", ""], ["VAS", "3±1"]], 0, 2, 1)


def test_visit_and_range_links():
    caption = "Scores at baseline"
    assert stats.visit(caption, caption, "VAS") == "baseline"
    assert stats.visit(caption, caption, "VAS / Week 1") is None
    assert stats.visit("Week 2", caption, "VAS") is None
    assert stats.visit("20 minutes", "Treatment", "VAS") == "minute 20"
    key = "NRS (0–10), Numerical Rating Scale, higher scores mean more pain"
    assert stats.legend_matches("Back pain 0–10", key, key)
    assert not stats.legend_matches("Back pain 0–100", key, key)
    assert not stats.legend_matches("Itch 0–10", key, key)
    assert not stats.legend_matches("Back pain 0–10", key, key + " and VAS")


def test_separated_notes_and_conflicting_error_definition():
    report = read(source("Mean (SE)", "4±1", "<p>Values are mean ± SD</p><p>Other notes</p>"))
    for c in report["tables"][0]["cells"]:
        assert c["dispersion"] == "conflicting SE and SD"
        assert c["status"] == "held"
