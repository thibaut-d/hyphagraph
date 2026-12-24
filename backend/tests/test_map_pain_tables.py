"""Guard the source-only layout boundary using tiny JATS tables."""

import pytest
from pydantic import ValidationError

from scripts.map_pain_tables import Layout, apply_layout, packet


def example(
    label="Pain VAS", note="Mean ± SD", passage="Pain severity measured with VAS", group="Treatment"
):
    source = f"""<article><front><article-meta><article-id pub-id-type="pmcid">PMC99</article-id>
    </article-meta></front><body><p>{passage}</p>
    <table-wrap id="T"><caption>{label}</caption>
    <table><thead><tr><th rowspan="2">Group</th><th colspan="2">Time</th></tr>
    <tr><th>Screening</th><th>Week 1</th></tr></thead><tbody>
    <tr><td>{group}</td><td>5.47 ± 1.62</td><td>5.47 ± 1.62</td></tr>
    <tr><td>Sham</td><td>3.0 ± 1.2</td><td>2.5 ± 1.2</td></tr></tbody></table>
    <table-wrap-foot>{note}</table-wrap-foot></table-wrap></body></article>""".encode()
    p = packet(source)
    block = dict(
        table="T",
        rows=[3, 4],
        columns=[2, 3],
        group="row:1",
        visit="column:2",
        scale="VAS",
        location="p1",
        quote="Pain severity measured with VAS",
    )
    return source, dict(pmcid=p["pmcid"], sha256=p["sha256"], blocks=[block])


def run(src, layout):
    return apply_layout(src, Layout.model_validate(layout))


def test_presented_values_are_source_only_and_repeats_are_not_merged():
    src, m = example()
    assert "5.47" not in str(packet(src))
    cells = run(src, m)["tables"][0]["cells"]
    assert len(cells) == 4
    assert all(
        c["status"] == "candidate"
        and not c["comparison_allowed"]
        and not c["independent_count_allowed"]
        for c in cells
    )
    assert cells[0]["possible_visit_conflict"] == [["T", 3, 3]]
    assert cells[0]["analysis"]["n"] is None
    assert cells[1]["header"] == "Time / Week 1"
    assert cells[1]["analysis"]["visit"] == "week 1"
    assert cells[2]["analysis"]["label"] == "Sham"
    assert cells[2]["value"] == "3.0"
    assert cells[2]["spread"] == "1.2"


@pytest.mark.parametrize(
    "key,value",
    [
        ("value", "3.4"),
        ("n", 12),
        ("label", "trial"),
        ("scale", "fake"),
        ("visit", "column:0"),
        ("rows", ["3"]),
    ],
)
def test_no_overrides(key, value):
    src, m = example()
    m["blocks"][0][key] = value
    with pytest.raises(ValidationError):
        run(src, m)


@pytest.mark.parametrize(
    "settings",
    [
        dict(note="Median and IQR"),
        dict(note="Mean ± SE or SD"),
        dict(label="Health status VAS"),
        dict(label="NRS"),
        dict(label="VAS and stiffness"),
        dict(label="VAS changes from baseline"),
        dict(group="All randomized"),
        dict(group="Per-protocol group"),
        dict(group="P-value"),
    ],
)
def test_holds_competing_measures_aggregates_and_uncertain_summaries(settings):
    report = run(*example(**settings))
    assert report["tables"][0]["cells"][0]["status"] == "held"


@pytest.mark.parametrize(
    "settings", [dict(passage="Not Pain severity measured with VAS"), dict(passage="Other text")]
)
def test_rejected_link_keeps_reason_and_map(settings):
    report = run(*example(**settings))
    assert report["rejected"][0]["reason"]
    assert report["tables"][0]["maps"]
    assert not report["tables"][0]["cells"]


def test_bad_locations_and_duplicate_mapping():
    src, m = example()
    with pytest.raises(ValueError, match="revision"):
        run(src + b" ", m)
    m["blocks"] *= 2
    with pytest.raises(ValueError, match="Overlapping"):
        run(src, m)
    m["blocks"] = m["blocks"][:1]
    m["blocks"][0]["visit"] = "column:3"
    assert len(run(src, m)["rejected"]) == 4
