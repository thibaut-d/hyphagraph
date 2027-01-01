"""Combining the effects of a dossier, against values computed apart."""
import pytest
from workshop_cases import EXPECTED, pool_dossier, study

from app.schemas.workshop import Dossier
from app.services.meta_analysis import _pool, compute, t_975


def result(dossier: dict):
    return compute(Dossier.model_validate(dossier))


def close(value, abs=1e-4):
    return pytest.approx(value, abs=abs)


def check(combined, studies, value, low, high, cautious_low, cautious_high):
    assert combined.studies == studies
    assert (combined.value, combined.low, combined.high) == close((value, low, high))
    assert (combined.cautious_low, combined.cautious_high) == close((cautious_low, cautious_high))


@pytest.mark.parametrize("df,expected", [(1, 12.706), (2, 4.303), (9, 2.262), (30, 2.042), (200, 1.972)])
def test_student_quantile(df, expected):
    assert t_975(df) == pytest.approx(expected, abs=5e-4)


def test_each_effect():
    effects = {effect.key: effect for effect in result(pool_dossier()).effects}
    assert effects.keys() == EXPECTED.keys()
    for key, (value, start_gap) in EXPECTED.items():
        assert (effects[key].value, effects[key].start_gap) == close((value, start_gap)), key
        assert effects[key].low < value < effects[key].high


def test_reference_result():
    computed = result(pool_dossier())
    combined = computed.combined
    check(combined, 10, -0.3242, -0.5563, -0.0920, -0.5921, -0.0562)
    assert (combined.tau2, combined.q) == close((0.0535, 16.0473))
    assert combined.i2 == close(43.92, 0.01)
    assert combined.people == 709
    assert sum(effect.weight for effect in computed.effects) == close(100)
    assert computed.method == "hedges-dl-hk-1"
    assert (computed.refusal, computed.left_out, computed.repeated) == (None, [], [])


def test_result_without_two():
    dossier = pool_dossier()
    dossier["removed"] = ["jain-2025", "shinde-2025"]
    computed = result(dossier)
    check(computed.combined, 8, -0.2041, -0.4881, 0.0798, -0.5467, 0.1384)
    assert computed.combined.i2 == close(25.01, 0.01)
    assert {(x.key, x.reason) for x in computed.left_out} == {("jain-2025", "removed"), ("shinde-2025", "removed")}


def test_without_each():
    without = {row.key: row.combined for row in result(pool_dossier()).without}
    assert without.keys() == EXPECTED.keys()
    shinde = without["shinde-2025"]
    assert (shinde.value, shinde.cautious_low, shinde.cautious_high) == close((-0.2542, -0.5032, -0.0052))


def test_cautious_is_never_narrower():
    pooled = _pool([(-0.30, 0.04), (-0.31, 0.04)])
    assert (pooled.low, pooled.high) == close((-0.5822, -0.0278))
    assert (pooled.cautious_low, pooled.cautious_high) == close((-2.1019, 1.4919))


@pytest.mark.parametrize("change,reason", [
    ({"figures": None}, "no_figures"),
    ({"intervention": {"mean": None, "spread": 1, "size": 20}}, "missing_value"),
    ({"comparator": {"mean": 1, "spread": 1, "size": None}}, "missing_size"),
    ({"comparator": {"mean": 1, "spread": 1, "size": 1}}, "missing_size"),
    ({"comparator": {"mean": 1, "spread": None, "size": 20}}, "missing_spread"),
    ({"spread_kind": "unknown"}, "unknown_spread_kind"),
    ({"high_means": "unknown"}, "unknown_direction"),
    ({"counted": "unknown"}, "unknown_unit"),
    ({"counted": "several_per_person"}, "several_per_person"),
    ({"intervention": {"mean": 1, "spread": 0, "size": 20},
      "comparator": {"mean": 2, "spread": 0, "size": 20}}, "zero_variance"),
])
def test_left_out_is_always_explained(change, reason):
    dossier = pool_dossier()
    changed = study(dossier, "lund-2008")
    if "figures" in change:
        changed.update(change)
    else:
        changed["figures"].update(change)
    computed = result(dossier)
    assert [(x.key, x.reason) for x in computed.left_out] == [("lund-2008", reason)]
    assert computed.combined.studies == 9


def test_every_study_is_somewhere():
    dossier = pool_dossier()
    study(dossier, "lund-2008")["decision"] = "pending"
    study(dossier, "assar-2020").update(decision="excluded", reason="Another comparator")
    study(dossier, "jain-2025")["figures"] = None
    computed = result(dossier)
    assert (computed.pending, len(computed.effects), len(computed.left_out)) == (1, 7, 1)


def test_same_trial_twice_is_refused():
    dossier = pool_dossier()
    study(dossier, "lund-2008")["same_trial_as"] = "assar-2020"
    study(dossier, "jain-2025")["same_trial_as"] = "assar-2020"
    computed = result(dossier)
    assert computed.refusal == "same_trial_twice"
    assert set(computed.repeated) == {"lund-2008", "assar-2020", "jain-2025"}
    assert (computed.combined, computed.without) == (None, [])
    assert all(effect.weight is None for effect in computed.effects)


def test_two_reports_linked_by_an_excluded_one_are_one_trial():
    dossier = pool_dossier()
    study(dossier, "lund-2008")["same_trial_as"] = "assar-2020"
    study(dossier, "jain-2025")["same_trial_as"] = "assar-2020"
    study(dossier, "assar-2020").update(decision="excluded", reason="Protocol")
    assert set(result(dossier).repeated) == {"lund-2008", "jain-2025"}
    dossier["removed"] = ["jain-2025"]
    assert result(dossier).refusal is None


def test_mixed_adjustment_is_reported():
    dossier = pool_dossier()
    for item in dossier["studies"]:
        item["figures"]["adjusted"] = item["key"] == "mohammadi-2026"
    assert result(dossier).mixed_adjustment is True
    for item in dossier["studies"]:
        item["figures"]["adjusted"] = True
    assert result(dossier).mixed_adjustment is False


def test_one_study_has_an_effect_but_no_result():
    dossier = pool_dossier()
    dossier["studies"] = dossier["studies"][:1]
    computed = result(dossier)
    assert (computed.refusal, len(computed.effects), computed.combined) == ("too_few", 1, None)


def test_two_studies_have_no_result_without_one():
    dossier = pool_dossier()
    dossier["studies"] = dossier["studies"][:2]
    assert [row.combined for row in result(dossier).without] == [None, None]


def test_start_gap_needs_every_start_value():
    dossier = pool_dossier()
    study(dossier, "lund-2008")["figures"]["start"][1]["sd"] = None
    effects = {effect.key: effect for effect in result(dossier).effects}
    assert effects["lund-2008"].start_gap is None


def test_extreme_figures_still_answer():
    dossier = pool_dossier()
    study(dossier, "lund-2008")["figures"].update(
        intervention={"mean": 1e9, "spread": 1e-9, "size": 2}, comparator={"mean": -1e9, "spread": 1e-9, "size": 2},
    )
    assert result(dossier).combined is not None


def test_impossible_figures_name_their_study_instead_of_failing():
    dossier = pool_dossier()
    dossier["studies"] = dossier["studies"][:3]
    bad = dossier["studies"][0]
    bad["figures"].update(
        intervention={"mean": 1000, "spread": 1e-7, "size": 20}, comparator={"mean": 5, "spread": 1e-7, "size": 20},
        spread_kind="sd",
    )
    computed = result(dossier)
    assert [(row.key, row.reason) for row in computed.left_out] == [(bad["key"], "implausible")]
    assert computed.combined.studies == 2


@pytest.mark.parametrize("sizes", [(2, 2), (1_000_000, 1_000_000)])
def test_the_largest_accepted_difference_still_combines(sizes):
    dossier = pool_dossier()
    dossier["studies"] = dossier["studies"][:2]
    for item, mean, size in zip(dossier["studies"], (99, 0), sizes):
        item["figures"].update(
            intervention={"mean": mean, "spread": 1, "size": size}, comparator={"mean": 0, "spread": 1, "size": size},
            spread_kind="sd",
        )
    assert result(dossier).combined.studies == 2
