"""Synthetic edge cases for the second reader. No test-set constants."""

import pytest

from scripts.check_table_context import check_proposal
from scripts.read_pain_tables import scan
from scripts.score_pain_tables import score


def article(rows, head="<th>Score</th><th>Arm A</th>", note="Mean (SD)"):
    return f"""<article><front><article-meta>
    <article-id pub-id-type="pmcid">PMC9</article-id></article-meta></front>
    <body><p>Measured on a 0–10 scale.</p></body><floats-group>
    <table-wrap id="T"><caption>{note}</caption><table>
    <thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>
    </table-wrap></floats-group></article>""".encode()


def row(label, value="6.1 (2.0)"):
    return f"<tr><td>{label}</td><td>{value}</td></tr>"


def cells(source):
    return scan(source)["tables"][0]["cells"]


def test_scoped_scale_and_notes():
    rows = (
        row("VAS", "")
        + row("Mean ± SD", '2 ± 0.3<xref ref-type="fn" rid="f">*</xref>')
        + row("Weight")
    )
    (item,) = cells(article(rows))
    assert item["footnotes"] == ["f"] and item["spread"] == "0.3"
    assert item["stub"] == "VAS / Mean ± SD"
    assert "visit" in item["context_required"]


def test_ignore_embedded_and_duplicate_articles():
    source = article(row("VAS"))
    body = source[source.index(b"<floats-group>") : source.index(b"</article>")]
    embedded = source.replace(b"</article>", b"<sub-article>" + body + b"</sub-article></article>")
    assert len(scan(embedded)["tables"]) == 1
    assert not cells(source.replace(b"</article>", body + b"</article>"))


def test_distinct_matching_columns_required():
    source = article(
        "<tr><td>Pain VAS</td><td>2</td><td>1</td></tr>",
        "<th>Measure</th><th>Mean</th><th>SD</th>",
        note="",
    )
    record = scan(source)
    (cell,) = cells(source)
    assert cell["sd_column"] == 3
    assert not cells(source.replace(b">SD<", b">SE<"))
    ref = dict(
        pmcid="PMC9",
        table="T",
        row=2,
        column=2,
        sd_column=3,
        mean=2,
        sd=1,
        visit="baseline",
        qualification="table",
    )
    assert score([record], [ref])["total"]["exact"] == 1
    ref["sd_column"] = 4
    assert score([record], [ref])["total"]["wrong"] == 1


@pytest.mark.parametrize(
    "label",
    ["VAS reduction", "Work VAS", "NRS sleep", "ΔVAS", "NRS nausea", "VAS fatigue", "VAS change"],
)
def test_other_measures(label):
    assert not cells(article(row(label)))


def test_mixed_section():
    items = cells(
        article(
            row("NRS", "") + row("") + row("Sex", "") + row("Female"),
            note="Mean (SD) or median (IQR)",
        )
    )
    assert [c["status"] for c in items] == ["held"]


def test_unknown_units_or_missing_sd_never_promoted():
    source = article(row("VAS"), note="Week 1")
    assert cells(source)[0]["status"] == "held"
    assert "unit" in cells(source)[0]["context_required"]


def test_proposals_are_bound_to_actual_sources_and_cannot_supply_numbers():
    source = article(row("Pain VAS"))
    report = scan(source)
    proposal = dict(
        pmcid="PMC9", table="T", row=2, column=2, spans={"unit": {"where": "p1", "quote": "0–10"}}
    )
    result = check_proposal(report, source, proposal)
    assert result["status"] == "requires review" and "visit" in result["unresolved"]
    for bad in [
        dict(proposal, mean=3),
        dict(proposal, column=8),
        dict(proposal, spans={"arm": {"where": "header", "quote": "arm D"}}),
    ]:
        with pytest.raises(ValueError):
            check_proposal(report, source, bad)
    with pytest.raises(ValueError):
        check_proposal(report, source + b" ", proposal)
