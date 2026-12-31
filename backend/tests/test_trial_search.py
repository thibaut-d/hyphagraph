from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.services.trial_evidence import trial_record
from app.services.trial_search import joint_visits, search_reports


def pair():
    def role(kind, slug):
        return SimpleNamespace(role_type=kind, entity_id=uuid4(), entity_slug=slug)

    context = [role("agent", "acupuncture"), role("condition", "fibromyalgia")]
    return [
        SimpleNamespace(roles=[*context, role("target", name)])
        for name in ("pain", "sleep-disturbances")
    ]


def test_trial_levels_and_exact_printed_visits():
    a, b = pair()
    matched = search_reports(a, b)
    assert matched == search_reports(b, a)
    direct, abstract, related = matched.reports
    assert direct.rows == ["NHP pain", "NHP sleep"]
    assert (direct.page, direct.table) == (621, 2)
    assert [v.months_after for v in direct.visits] == [None, 0, 1, 3]
    assert [v.means for v in direct.visits] == [
        [82.56, 59.76], [19.72, 23.30], [18.3, 12.73], [18.64, 9.7]
    ]
    assert abstract.kind == "abstract" and not abstract.visits
    assert related.kind == "related" and related.rows[-1] == "Rest"


@pytest.mark.parametrize("index", [0, 1, 2])
def test_unresolved_or_ambiguous_path(index):
    a, b = pair()
    b.roles.append(b.roles[index])
    assert search_reports(a, b) is None
    b.roles.pop()
    b.roles[index] = SimpleNamespace(**vars(b.roles[index]))
    b.roles[index].entity_id = uuid4() if index < 2 else a.roles[index].entity_id
    assert search_reports(a, b) is None


def test_joint_measure_requires_same_group_and_actual_visit_not_name():
    trial = trial_record("29220534").model_copy(deep=True)
    a, b = trial.measures["nhp_pain"], trial.measures["nhp_sleep"]
    b.visits["other"] = b.visits.pop("month")
    b.visits["late"].months_after = 4
    b.visits["baseline"].observations.pop("acupuncture")
    b.visits["end"].observations["acupuncture"].mean = None
    assert [v.months_after for v in joint_visits(a, b, "acupuncture")] == [1]
