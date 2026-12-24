"""Only synthetic development cases. Evaluation articles are held out."""

import pytest

from scripts.benchmark_pain_tables import scan


def example(note="Means (standard deviation)", label="Pain VAS", score="4.3 ± 1.2"):
    return f"""<article><body><table-wrap id="x"><table><thead>
    <tr><th rowspan="2">Pain scale</th><th colspan="2">Group A</th></tr>
    <tr><th>Entry</th><th>After</th></tr></thead><tbody>
    <tr><td>{label}</td><td>5.6 (2.1)</td><td>{score}</td></tr>
    </tbody></table><table-wrap-foot>{note}</table-wrap-foot></table-wrap></body></article>"""


def table(xml):
    return scan(xml.encode())["tables"][0]


def test_generic_merged_headers():
    first, last = table(example())["cells"]
    assert last["header"] == "Group A / After"
    assert first["value"] == "5.6" and last["spread"] == "1.2"
    assert (last["row"], last["column"]) == (3, 3)
    assert first["status"] == last["status"] == "candidate"


@pytest.mark.parametrize("note", ["", "Mean ± SE", "Median (IQR)", "Means (SD) or medians"])
def test_uncertain_statistics_are_held(note):
    assert all(c["status"] != "candidate" for c in table(example(note))["cells"])


@pytest.mark.parametrize("label", ["Total", "Fatigue VAS", "NRS sleep"])
def test_other_outcomes(label):
    assert table(example(label=label))["cells"] == []


def test_rejects_bad_structure_or_interval():
    assert table(example().replace('colspan="2"', 'colspan="4"'))["status"] == "ragged table"
    assert len(table(example(score="1.5 (0.9–2.1)"))["cells"]) == 1
    assert table(example(score="2.3 ± −1.4"))["cells"][1]["status"] == "negative spread"
