"""Synthetic tests for offline context checks and contradictory evidence."""

from hashlib import sha256

import pytest
from pydantic import ValidationError

from scripts.audit_pain_context import Proposal, audit, packet


def sample(label="Pain VAS", value="3.1 ± 1.2", note="Mean ± SD. ROM = range of motion."):
    return f"""<article><front><article-meta><article-id pub-id-type="pmcid">PMC99</article-id>
    </article-meta></front><body><p>Group A: Standard</p><p>Group A: Sham</p>
    <p>Group B: Other</p><p>Post: first visit</p><p>Post: last visit</p>
    <table-wrap id="T"><caption>Scores by arm</caption>
    <table><thead><tr><th>Rating</th><th>Arm</th><th>Post</th></tr></thead>
    <tbody><tr><td>{label}</td><td>A</td><td>{value}</td></tr></tbody></table>
    <table-wrap-foot>{note}</table-wrap-foot></table-wrap></body></article>""".encode()


def evidence(text, loc, tag="A"):
    return dict(
        field="arm" if tag == "A" else "visit",
        axis="stub" if tag == "A" else "header",
        token=tag,
        quote=text,
        location=loc,
        label=text.split(": ")[-1],
    )


def proposal(src, items):
    return Proposal(pmcid="PMC99", sha256=sha256(src).hexdigest(), table="T", evidence=items)


def result(src, items=None):
    return audit(src, [proposal(src, items)] if items else [])["tables"][0]


def test_narrow_rom_exception_and_non_pain():
    c = result(sample())["cells"][0]
    assert c["reader_status"] == "held" and c["status"] == "candidate"
    assert not c["comparison_allowed"] and "unit" in c["unresolved"]
    general = result(sample(label="EQ-VAS"))
    assert general["cells"] == [] and general["other_outcomes"][0]["status"] == "excluded"
    assert result(sample(label="VAS"))["cells"][0]["status"] == "held"


@pytest.mark.parametrize(
    "note",
    [
        "Median and range",
        "Mean ± SD or mean ± SE",
        "SD or IQR",
        "Mean ± SD or median (IQR)",
        "SD, 95% confidence interval",
    ],
)
def test_uncertain_summaries_stay_held(note):
    assert result(sample(note=note))["cells"][0]["status"] == "held"


def test_parentheses_and_brackets_have_distinct_keys():
    key = "Mean (SD)/median [Q1; Q3] or n (%). ROM = range of motion."
    assert result(sample(value="4 (1)", note=key))["cells"][0]["status"] == "candidate"
    assert not result(sample(value="4 [2; 7]", note=key))["cells"]
    assert (
        result(sample(value="4 (1)", note="mean (SD) or median (range)"))["cells"][0]["status"]
        == "held"
    )


@pytest.mark.parametrize(
    "items,field",
    [
        ([evidence("Group A: Standard", "p1"), evidence("Group A: Sham", "p2")], "arm"),
        (
            [
                evidence("Post: first visit", "p4", "Post"),
                evidence("Post: last visit", "p5", "Post"),
            ],
            "visit",
        ),
    ],
)
def test_conflicts_are_retained_regardless_of_order(items, field):
    for ordered in [items, items[::-1]]:
        c = result(sample(), ordered)["cells"][0]
        assert c["disposition"] == "conflict" and c["conflicts"] == [field]
        assert len(c["sources"]) == 2 and not c["comparison_allowed"]


def test_wrong_group_wrong_location_and_changed_source():
    src = sample()
    for invalid in [
        evidence("Group B: Other", "p3"),
        evidence("Group A: Sham", "p1"),
        dict(evidence("Group B: Other", "p3"), token="B"),
    ]:
        with pytest.raises(ValueError):
            result(src, [invalid])
    with pytest.raises(ValidationError):
        proposal(src, [dict(evidence("Group A: Standard", "p1"), mean=0)])
    with pytest.raises(ValueError, match="revision"):
        audit(src + b" ", [proposal(src, [evidence("Group A: Standard", "p1")])])


def test_scale_definition_supports_numeric_review_without_authorizing_use():
    src = sample(label="VAS").replace(b"Group B: Other", b"VAS for pain")
    item = dict(
        field="outcome", axis="stub", token="VAS", location="p3", quote="VAS for pain", label="pain"
    )
    c = result(src, [item])["cells"][0]
    assert c["status"] == "candidate" and not c["comparison_allowed"]
    with pytest.raises(ValueError):
        result(src.replace(b"VAS for pain", b"not VAS for pain"), [item])


def test_skip_test_statistics_and_support_caption_only_scale():
    footnote = sample(label="Treatment", note="Mean (SD) of pain intensity obtained by the NRS.")
    assert result(footnote)["cells"] == []
    src = sample(label="Treatment", note="").replace(
        b"Scores by arm", b"Mean (SD) of pain intensity obtained by the NRS."
    )
    assert result(src)["cells"][0]["pain_link"] == "scale caption"
    stats = sample(value="3 (0.25)").replace(b"Post</th>", b"F or chi-square(p)</th>")
    assert result(stats)["cells"] == []
    assert result(sample("EQ-5D VAS"))["other_outcomes"]


def test_numeric_arm_name_and_qualified_control_do_not_collapse():
    src = sample("500 group").replace(b"<td>A</td>", b"<td>VAS</td>")
    assert result(src)["cells"][0]["stub"] == "500 group / VAS"
    src = (
        sample()
        .replace(b"<td>A</td>", b"<td>Sham acupuncture</td>")
        .replace(b"Group B: Other", b"Acupuncture")
    )
    item = dict(
        field="arm",
        axis="stub",
        token="Acupuncture",
        location="p3",
        quote="Acupuncture",
        label="Acupuncture",
    )
    with pytest.raises(ValueError, match="axis"):
        result(src, [item])


def test_packet_provenance_and_unmatched_input():
    p = packet(sample())
    assert p["locations"]["p2"] == "Group A: Sham"
    assert p["tables"][0]["axes"][0]["column"] == 3
    assert "value" not in p["tables"][0]["axes"][0]
    item = proposal(sample(), [evidence("Group A: Standard", "p1")])
    with pytest.raises(ValueError, match="duplicate"):
        audit(sample(), [item, item])
