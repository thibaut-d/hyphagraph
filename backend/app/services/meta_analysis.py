"""Combine the effects of a dossier: Hedges g, random effects, no storage, no model.

Method `hedges-dl-hk-1`: final means of two groups, DerSimonian-Laird between-study
variance, and a cautious Hartung-Knapp interval whose factor is never below 1. Any change
to a formula needs a new method name.
"""
from functools import lru_cache
from math import exp, lgamma, log, sqrt
from typing import NamedTuple

from app.schemas.meta_analysis import (
    Combined,
    Effect,
    LeftOut,
    LeftOutReason,
    MetaResult,
    WithoutOne,
)
from app.schemas.workshop import Dossier, Figures

Z = 1.959964
# In common standard deviations. Beyond it the figures were misread; rounding would also
# break the pooling, whose weights would differ by too much.
LARGEST_EFFECT = 100


def standardized_difference(
    a: float, sd_a: float, n: int, b: float, sd_b: float, m: int, *, corrected: bool,
) -> float | None:
    """(a - b) over the common SD, with Hedges' correction if asked; None when that SD is zero."""
    pooled = sqrt(((n - 1) * sd_a**2 + (m - 1) * sd_b**2) / (n + m - 2))
    if not pooled:
        return None
    score = (a - b) / pooled
    return score * (1 - 3 / (4 * (n + m) - 9)) if corrected else score


def _beta(a: float, b: float, x: float) -> float:
    """Regularized incomplete beta function, by continued fraction."""
    front = exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * log(x) + b * log(1 - x)) / a
    c, d = 1.0, 1 / (1 - (a + b) * x / (a + 1))
    h = d
    for i in range(1, 400):
        for step in (
            i * (b - i) * x / ((a + 2 * i - 1) * (a + 2 * i)),
            -(a + i) * (a + b + i) * x / ((a + 2 * i) * (a + 2 * i + 1)),
        ):
            d, c = 1 / (1 + step * d), 1 + step / c
            h *= d * c
        if abs(d * c - 1) < 1e-14:
            return front * h
    raise ArithmeticError("No convergence")


def _two_sided(t: float, df: int) -> float:
    """Probability for Student's t to fall outside [-t, t]."""
    x = df / (df + t * t)
    a, b = df / 2, 0.5
    return _beta(a, b, x) if x < (a + 1) / (a + b + 2) else 1 - _beta(b, a, 1 - x)


@lru_cache(maxsize=256)
def t_975(df: int) -> float:
    low, high = 1e-6, 20.0
    for _ in range(60):
        middle = (low + high) / 2
        low, high = (middle, high) if _two_sided(middle, df) > 0.05 else (low, middle)
    return (low + high) / 2


class _Pooled(NamedTuple):
    value: float
    low: float
    high: float
    cautious_low: float
    cautious_high: float
    i2: float
    tau2: float
    q: float
    weights: list[float]


def _pool(effects: list[tuple[float, float]]) -> _Pooled:
    """Random-effects result of at least two (value, variance)."""
    df = len(effects) - 1
    fixed = [1 / variance for _, variance in effects]
    total = sum(fixed)
    center = sum(w * g for w, (g, _) in zip(fixed, effects)) / total
    q = sum(w * (g - center) ** 2 for w, (g, _) in zip(fixed, effects))
    tau2 = max(0.0, (q - df) / (total - sum(w * w for w in fixed) / total))
    weights = [1 / (variance + tau2) for _, variance in effects]
    total = sum(weights)
    value = sum(w * g for w, (g, _) in zip(weights, effects)) / total
    error = sqrt(1 / total)
    # The floor keeps this interval at least as wide as the usual one when few studies agree.
    factor = max(1.0, sum(w * (g - value) ** 2 for w, (g, _) in zip(weights, effects)) / df)
    cautious = t_975(df) * error * sqrt(factor)
    return _Pooled(
        value, value - Z * error, value + Z * error, value - cautious, value + cautious,
        max(0.0, (q - df) / q) * 100 if q else 0.0, tau2, q, [100 * w / total for w in weights],
    )


class _Row(NamedTuple):
    key: str
    value: float
    variance: float
    people: int
    start_gap: float | None


def _read(key: str, figures: Figures | None) -> _Row | LeftOutReason:
    if figures is None:
        return "no_figures"
    a, b = figures.intervention, figures.comparator
    if a.mean is None or b.mean is None:
        return "missing_value"
    if a.size is None or b.size is None or min(a.size, b.size) < 2:
        return "missing_size"
    if a.spread is None or b.spread is None:
        return "missing_spread"
    if figures.spread_kind == "unknown":
        return "unknown_spread_kind"
    if figures.high_means == "unknown":
        return "unknown_direction"
    if figures.counted == "unknown":
        return "unknown_unit"
    if figures.counted == "several_per_person":
        return "several_per_person"
    n, m = a.size, b.size
    sd_a, sd_b = (a.spread, b.spread) if figures.spread_kind == "sd" else (a.spread * sqrt(n), b.spread * sqrt(m))
    sign = -1 if figures.high_means == "better" else 1
    value = standardized_difference(a.mean, sd_a, n, b.mean, sd_b, m, corrected=True)
    if value is None:
        return "zero_variance"
    if abs(value) > LARGEST_EFFECT:
        return "implausible"
    gap = None
    if figures.start:
        x, y = figures.start
        if x.mean is not None and x.sd is not None and y.mean is not None and y.sd is not None:
            gap = standardized_difference(x.mean, x.sd, n, y.mean, y.sd, m, corrected=True)
    return _Row(
        key, sign * value, (n + m) / (n * m) + value**2 / (2 * (n + m)), n + m,
        None if gap is None else sign * gap,
    )


def _repeated(dossier: Dossier, rows: list[_Row]) -> list[str]:
    """Computable studies that share their trial with another, even through a third one."""
    group = {study.key: study.key for study in dossier.studies}
    for study in dossier.studies:
        if study.same_trial_as is not None:
            old, new = group[study.key], group[study.same_trial_as]
            group = {key: new if value == old else value for key, value in group.items()}
    trials = [group[row.key] for row in rows]
    return [row.key for row, trial in zip(rows, trials) if trials.count(trial) > 1]


def _combine(rows: list[_Row]) -> tuple[Combined, list[float]] | None:
    if len(rows) < 2:
        return None
    *numbers, weights = _pool([(row.value, row.variance) for row in rows])
    fields = dict(zip(_Pooled._fields, numbers))
    return Combined(studies=len(rows), people=sum(row.people for row in rows), **fields), weights


def compute(dossier: Dossier) -> MetaResult:
    rows: list[_Row] = []
    left_out: list[LeftOut] = []
    included = {study.key: study for study in dossier.studies if study.decision == "included"}
    for key, study in included.items():
        read = "removed" if key in dossier.removed else _read(key, study.figures)
        if isinstance(read, _Row):
            rows.append(read)
        else:
            left_out.append(LeftOut(key=key, reason=read))
    repeated = _repeated(dossier, rows)
    pooled = None if repeated else _combine(rows)
    combined, weights = pooled or (None, [None] * len(rows))
    adjusted = [study.figures.adjusted is True for row in rows if (study := included[row.key]).figures]
    without = []
    if combined:
        for row in rows:
            rest = _combine([other for other in rows if other is not row])
            without.append(WithoutOne(key=row.key, combined=rest and rest[0]))
    return MetaResult(
        method=dossier.method,
        effects=[
            Effect(
                key=row.key, value=row.value, low=row.value - Z * sqrt(row.variance),
                high=row.value + Z * sqrt(row.variance), weight=weight, start_gap=row.start_gap,
            )
            for row, weight in zip(rows, weights)
        ],
        left_out=left_out,
        pending=sum(study.decision == "pending" for study in dossier.studies),
        combined=combined,
        refusal="same_trial_twice" if repeated else None if combined else "too_few",
        repeated=repeated,
        mixed_adjustment=any(adjusted) and not all(adjusted),
        without=without,
    )
