"""Use artificial layouts with deliberately different observations from the catalogue."""

import pytest

from app.services.trial_evidence import compare_table, explain_trial, get_trial_explanation
from app.services.trial_table_extraction import _karatay, extract_table


def karatay_page():
    row = " 6.00 61.01*** 2.00 6 1.02 3.00 ± 1.03 >0.05 <0.001 "
    return "Table 1 AcG (N¼24) ShG (N ¼25) SimG (N ¼23) P AcG-ShG P AcG-SimG VAS " + row.join(
        [
            "Baseline",
            "After treatments",
            "1 mo after treatment",
            "3 mo after treatment",
            "Number of tender points",
        ]
    )


def martin_text():
    return (
        "TABLE 3. Results of the Fibromyalgia Impact Questionnaire (FIQ) "
        "Baseline Immediately after treatment 1 mo after treatment 7 mo after treatment "
        + "Acu- P " * 4
        + "Symptoms "
        + "puncture Control value " * 4
        + "FIQ Total score 7.0±2.0 Pain "
        + " ".join(f"{i}.0±1.1 3.2±1.2 .67" for i in range(4))
        + " Fatigue 3.4±1.7 MPI Pain severity 9.0±1.8 mean ± 1 SD"
    )


def test_decodes_glyph_in_context_only():
    values = _karatay(karatay_page())
    assert values["late"].observations["acupuncture"].mean == 6
    assert values["baseline"].observations["sham"].sd == 1.02
    assert values["month"].observations["simulated"].sd == 1.03


@pytest.mark.parametrize(
    "old,new",
    [
        ("AcG (N¼24) ShG (N ¼25)", "ShG (N ¼25) AcG (N¼24)"),
        ("1 mo", "3 mo"),
        ("61.01", "1.01"),
        ("3.00 ±", "— ±"),
        ("Table 1", "Table 1 Table 1"),
    ],
)
def test_rejects_malformed_vas(old, new):
    with pytest.raises(ValueError):
        _karatay(karatay_page().replace(old, new, 1))


def test_does_not_extract_mpi_or_total():
    result = extract_table("16770975", martin_text().encode(), indexed_text=True)
    assert result.visits["baseline"].observations["electroacupuncture"].mean == 0
    assert result.visits["late"].observations["electroacupuncture"].mean == 3
    assert result.visits["end"].observations["simulation"].sd == 1.2


@pytest.mark.parametrize(
    "old,new",
    [
        (" Pain ", " Pain Pain "),
        ("7 mo", "6 mo"),
        ("Control", "Comparator"),
        ("2.0±1.1", "2.0"),
        ("1 SD", "1 SE"),
        (" Pain ", " Severity "),
    ],
)
def test_rejects_malformed_fiq(old, new):
    with pytest.raises(ValueError):
        extract_table("16770975", martin_text().replace(old, new, 1).encode(), indexed_text=True)


@pytest.mark.parametrize(
    "pmid,total,source",
    [
        ("29220534", 12, "pdf"),
        ("16770975", 8, "indexed_text"),
    ],
)
def test_published_tables(pmid, total, source):
    response = get_trial_explanation(pmid)
    audit = response.extraction
    assert audit.total == audit.matched == total
    assert audit.candidate.input_kind == source
    assert audit.revision == response.trial.revision
    assert response.validation == "unreviewed"


def test_changes_and_missing_values_never_modify_checks():
    response = get_trial_explanation("29220534")
    candidate = response.extraction.candidate.model_copy(deep=True)
    observations = candidate.visits["month"].observations
    observations["sham"].sd += 0.001
    observations["acupuncture"].mean = None
    del observations["simulated"]
    del candidate.visits["late"]
    audit = compare_table(response.trial, candidate)
    assert (audit.matched, audit.total) == (6, 12)
    assert audit.results["month"] == {
        "sham": "different",
        "acupuncture": "missing",
        "simulated": "missing",
    }
    assert explain_trial(response.trial).checks == response.checks


@pytest.mark.parametrize(
    "field,value",
    [
        ("doi", "10.1234/other"),
        ("page", 100),
        ("instrument", "fiq"),
        ("row", "MPI"),
    ],
)
def test_incompatible_source(field, value):
    response = get_trial_explanation("16770975")
    with pytest.raises(ValueError):
        compare_table(
            response.trial, response.extraction.candidate.model_copy(update={field: value})
        )


def test_visit_offset_is_not_just_a_label():
    response = get_trial_explanation("16770975")
    candidate = response.extraction.candidate.model_copy(deep=True)
    candidate.visits["late"].months_after = 3
    with pytest.raises(ValueError, match="offset"):
        compare_table(response.trial, candidate)
