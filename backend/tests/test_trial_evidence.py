"""Checks on the published data and on missing or inconsistent observations."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.explain import router
from app.schemas.trial_evidence import Trial
from app.services.trial_evidence import explain_trial, get_trial_explanation


def karatay():
    return get_trial_explanation("29220534").trial.model_dump()


def estimates(data, visit="month"):
    record = Trial.model_validate(data)
    return explain_trial(record).checks["pain_vs_sham"][visit].estimates


@pytest.mark.parametrize(
    "pmid,g,d,end,months",
    [("29220534", -1.25, -1.07, -0.88, 3), ("16770975", -0.40, -0.51, -0.28, 7)],
)
def test_reported_timepoints(pmid, g, d, end, months):
    result = get_trial_explanation(pmid)
    checks = result.checks["pain_vs_sham"]
    jin, ye = checks["month"].estimates
    assert (round(jin.value, 2), round(ye.value, 2)) == (g, d)
    assert jin.agrees and ye.agrees
    assert checks["end"].estimates[0].reason == "different_visit"
    assert round(checks["end"].estimates[1].value, 2) == end
    assert not checks["end"].estimates[1].agrees
    assert result.trial.measures["pain"].visits["late"].months_after == months
    assert all(c.reason == "outside_scope" and c.value is None for c in checks["late"].estimates)


def test_not_bound_to_names_or_record_order():
    data = karatay()
    data["pmid"] = "1234"
    data["contrasts"]["pain_vs_sham"]["figures"].reverse()
    data["arms"] = dict(reversed(data["arms"].items()))
    data["measures"]["pain"]["visits"]["month"]["observations"]["simulated"]["mean"] = 0.0
    a, b = estimates(data)
    assert a.review == "41625751" and a.agrees and b.agrees


@pytest.mark.parametrize(
    "fault", ["arm", "measure", "visit", "control", "duplicate", "baseline", "negative", "nan"]
)
def test_invalid_record_fails_closed(fault):
    data = karatay()
    contrast = data["contrasts"]["pain_vs_sham"]
    visits = data["measures"]["pain"]["visits"]
    if fault == "arm":
        contrast["comparator"] = "unknown"
    if fault == "measure":
        contrast["measure"] = "another_question"
    if fault == "visit":
        contrast["figures"][0]["change_visit"] = "late"
    if fault == "control":
        contrast["comparator"] = "simulated"
    if fault == "duplicate":
        visits["month"]["months_after"] = 0
    if fault == "baseline":
        del visits["baseline"]
    if fault in ("negative", "nan"):
        visits["month"]["observations"]["sham"]["sd"] = (
            -1.0 if fault == "negative" else float("nan")
        )
    with pytest.raises(ValidationError):
        estimates(data)


def test_missing_values_never_borrowed():
    data = karatay()
    obs = data["measures"]["pain"]["visits"]["month"]["observations"]
    obs["sham"]["sd"] = None
    g, d = estimates(data)
    assert g.agrees and d.reason == "missing_sd"
    obs["sham"]["sd"] = obs["acupuncture"]["sd"] = 0.0
    assert estimates(data)[1].reason == "zero_variance"
    del obs["sham"]
    assert all(c.reason == "missing_value" for c in estimates(data))


def test_change_verification_and_size():
    data = karatay()
    data["measures"]["pain"]["visits"]["baseline"]["observations"]["sham"]["mean"] = 1.0
    assert estimates(data)[0].reason == "change_mismatch"
    data["arms"]["sham"]["size"] = None
    assert all(c.reason == "missing_size" for c in estimates(data))


def test_read_only_route():
    app = FastAPI()
    app.include_router(router, prefix="/api/explain")
    with TestClient(app) as client:
        path = "/api/explain/trials/"
        response = client.get(path + "29220534")
        assert response.status_code == 200
        assert response.json()["validation"] == "unreviewed"
        assert response.json()["trial"]["arms"]["simulated"]["size"] == 23
        assert client.get(path + "11111").json() is None
        assert client.get(path + "not-a-pmid").status_code == 422
        assert client.post(path + "29220534").status_code == 405
