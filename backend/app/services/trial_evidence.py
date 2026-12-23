"""Read-only trial evidence. Checks are never inputs to the consensus scorer."""

from functools import lru_cache
from math import sqrt
from pathlib import Path

from pydantic import TypeAdapter

from app.schemas.trial_evidence import (
    Calculation,
    Contrast,
    FigureRow,
    Reason,
    Trial,
    TrialExplanation,
    VisitCheck,
)


@lru_cache(maxsize=1)
def _catalog() -> dict[str, Trial]:
    path = Path(__file__).resolve().parents[2] / "data" / "trial_observations.json"
    records = TypeAdapter(list[Trial]).validate_json(path.read_bytes())
    indexed = {record.pmid: record for record in records}
    if len(indexed) != len(records) or len({r.doi.lower() for r in records}) != len(records):
        raise ValueError("Duplicate primary publication")
    return indexed


def _estimate(
    trial: Trial,
    contrast: Contrast,
    visit: str,
    figure: FigureRow,
    changes: dict[str, float | None],
) -> Calculation:
    def unavailable(reason: Reason) -> Calculation:
        return Calculation(review=figure.review, reason=reason)

    if visit not in contrast.check_visits:
        return unavailable("outside_scope")
    a, b = contrast.intervention, contrast.comparator
    n, m = trial.arms[a].size, trial.arms[b].size
    if n is None or m is None or min(n, m) < 2:
        return unavailable("missing_size")
    data = trial.measures[contrast.measure].visits[visit].observations
    if figure.method == "change_g":
        if visit != figure.change_visit:
            return unavailable("different_visit")
        if figure.changes is None:
            return unavailable("missing_value")
        data = figure.changes
        for arm in (a, b):
            value, printed = changes[arm], data[arm].mean
            if value is None or printed is None:
                return unavailable("missing_value")
            if round(value, 2) != round(printed, 2):
                return unavailable("change_mismatch")
    x, y = data.get(a), data.get(b)
    if x is None or y is None or x.mean is None or y.mean is None:
        return unavailable("missing_value")
    if x.sd is None or y.sd is None:
        return unavailable("missing_sd")
    pooled = sqrt(((n - 1) * x.sd**2 + (m - 1) * y.sd**2) / (n + m - 2))
    if not pooled:
        return unavailable("zero_variance")
    score = (x.mean - y.mean) / pooled
    if figure.method == "change_g":
        score *= 1 - 3 / (4 * (n + m) - 9)
    return Calculation(
        review=figure.review, value=score, agrees=round(score, 2) == round(figure.smd, 2)
    )


def explain_trial(trial: Trial) -> TrialExplanation:
    checks: dict[str, dict[str, VisitCheck]] = {}
    for key, contrast in trial.contrasts.items():
        visits = trial.measures[contrast.measure].visits
        baseline = visits["baseline"].observations
        checks[key] = {}
        for visit, record in visits.items():
            if visit == "baseline":
                continue
            changes: dict[str, float | None] = {}
            for arm in (contrast.intervention, contrast.comparator):
                start, end = baseline.get(arm), record.observations.get(arm)
                changes[arm] = (
                    end.mean - start.mean
                    if start and end and start.mean is not None and end.mean is not None
                    else None
                )
            checks[key][visit] = VisitCheck(
                changes=changes,
                estimates=[_estimate(trial, contrast, visit, f, changes) for f in contrast.figures],
            )
    return TrialExplanation(trial=trial, checks=checks)


def get_trial_explanation(pmid: str) -> TrialExplanation | None:
    trial = _catalog().get(pmid)
    return explain_trial(trial) if trial is not None else None
