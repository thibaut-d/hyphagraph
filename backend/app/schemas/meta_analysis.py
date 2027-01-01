"""Result of a meta-analysis. Computed at each request, never stored."""
from typing import Literal

from app.schemas.base import Schema

LeftOutReason = Literal[
    "no_figures", "missing_value", "missing_size", "missing_spread", "unknown_spread_kind",
    "unknown_direction", "unknown_unit", "several_per_person", "zero_variance",
    "implausible", "removed",
]


class Effect(Schema):
    """Negative favours the intervention."""

    key: str
    value: float
    low: float
    high: float
    weight: float | None  # percent; None without a combined result
    start_gap: float | None  # difference before treatment, same sign as value


class LeftOut(Schema):
    key: str
    reason: LeftOutReason


class Combined(Schema):
    studies: int
    people: int
    value: float
    low: float
    high: float
    cautious_low: float
    cautious_high: float
    i2: float
    tau2: float
    q: float


class WithoutOne(Schema):
    key: str
    combined: Combined | None


class MetaResult(Schema):
    method: str
    effects: list[Effect]
    left_out: list[LeftOut]
    pending: int
    combined: Combined | None
    refusal: Literal["too_few", "same_trial_twice"] | None
    repeated: list[str]
    mixed_adjustment: bool
    without: list[WithoutOne]
