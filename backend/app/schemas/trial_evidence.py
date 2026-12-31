"""Source observations and separate, provisional methods for checking review rows."""

from typing import Annotated, Literal, Self

from pydantic import ConfigDict, Field, FiniteFloat, PositiveInt, model_validator

from app.schemas.base import Schema

Key = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_-]*$")]
PMID = Annotated[str, Field(pattern=r"^[1-9][0-9]{0,8}$")]


class Record(Schema):
    model_config = ConfigDict(strict=True, allow_inf_nan=False)


class Label(Record):
    en: str = Field(min_length=1)
    fr: str = Field(min_length=1)


class Arm(Record):
    label: Label
    # Number in the published analysis group, not a visit-specific count.
    size: PositiveInt | None


class Observation(Record):
    mean: FiniteFloat | None
    sd: FiniteFloat | None = Field(ge=0)


class Visit(Record):
    anchor: Literal["baseline", "treatment_end"]
    months_after: int = Field(ge=0)
    # A missing arm is not a zero and never borrows a neighbouring observation.
    observations: dict[Key, Observation]


class Measure(Record):
    outcome: Key
    instrument: Key
    label: Label
    row: str = Field(min_length=1)
    table: PositiveInt
    page: PositiveInt
    visits: dict[Key, Visit]


class FigureRow(Record):
    review: PMID
    author: str = Field(min_length=1)
    figure: str = Field(min_length=1)
    subgroup: str | None
    reference: PositiveInt
    link: Literal["explicit", "candidate"]
    smd: FiniteFloat
    # Hypothesis being tested, not a claim about the authors' exact procedure.
    method: Literal["change_g", "endpoint_d"]
    changes: dict[Key, Observation] | None = None
    change_visit: Key | None = None


class Contrast(Record):
    measure: Key
    intervention: Key
    comparator: Key
    default_visit: Key
    check_visits: list[Key]
    figures: list[FigureRow] = Field(min_length=1)
    caveat: Label


class Exposure(Record):
    sessions: PositiveInt
    min_weeks: PositiveInt
    max_weeks: PositiveInt

    @model_validator(mode="after")
    def check_duration(self) -> Self:
        if self.min_weeks > self.max_weeks:
            raise ValueError("Reversed duration range")
        return self


class Trial(Record):
    revision: PositiveInt
    pmid: PMID
    doi: str = Field(pattern=r"^10\.\d{4,9}/\S+$")
    design: Label
    duration: Exposure
    arms: dict[Key, Arm] = Field(min_length=2)
    measures: dict[Key, Measure] = Field(min_length=1)
    contrasts: dict[Key, Contrast] = Field(min_length=1)

    @model_validator(mode="after")
    def check_references(self) -> Self:
        for measure in self.measures.values():
            visits = measure.visits
            if "baseline" not in visits:
                raise ValueError("Missing baseline")
            seen = set()
            for key, visit in visits.items():
                if (key == "baseline") != (visit.anchor == "baseline"):
                    raise ValueError("Invalid baseline anchor")
                if key == "baseline" and visit.months_after:
                    raise ValueError("Offset baseline")
                point = (visit.anchor, visit.months_after)
                if point in seen or visit.observations.keys() - self.arms.keys():
                    raise ValueError("Repeated visit or unknown arm")
                seen.add(point)
        for contrast in self.contrasts.values():
            if contrast.measure not in self.measures:
                raise ValueError("Unknown measure")
            arms = {contrast.intervention, contrast.comparator}
            if len(arms) != 2 or not arms <= self.arms.keys():
                raise ValueError("Invalid contrast arms")
            checks = set(contrast.check_visits)
            if (
                contrast.default_visit not in checks
                or "baseline" in checks
                or checks - self.measures[contrast.measure].visits.keys()
            ):
                raise ValueError("Invalid check visit")
            reviews = set()
            for figure in contrast.figures:
                if figure.review in reviews or figure.review == self.pmid:
                    raise ValueError("Repeated or self-referential review")
                reviews.add(figure.review)
                if figure.method == "change_g":
                    if (
                        figure.change_visit not in checks
                        or figure.changes is None
                        or figure.changes.keys() != arms
                    ):
                        raise ValueError(
                            "Change scores must identify both arms and one candidate visit"
                        )
                elif figure.changes is not None or figure.change_visit is not None:
                    raise ValueError("Endpoint check cannot reuse changes")
        return self


Reason = Literal[
    "outside_scope",
    "missing_value",
    "missing_size",
    "missing_sd",
    "zero_variance",
    "change_mismatch",
    "different_visit",
]


class Calculation(Schema):
    review: PMID
    value: FiniteFloat | None = None
    agrees: bool | None = None
    reason: Reason | None = None


class VisitCheck(Schema):
    changes: dict[Key, FiniteFloat | None]
    estimates: list[Calculation]


class TableCandidate(Record):
    pmid: PMID
    doi: str
    parser: Literal["pain-tables-1"]
    input_kind: Literal["pdf", "indexed_text"]
    input_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    table: PositiveInt
    page: PositiveInt
    row: str
    instrument: Key
    outcome: Key
    visits: dict[Key, Visit] = Field(min_length=1)


class TableAudit(Schema):
    candidate: TableCandidate
    measure: Key
    revision: PositiveInt
    # Visit then arm. A match requires both numbers, without rounding.
    results: dict[Key, dict[Key, Literal["match", "missing", "different"]]]
    matched: int
    total: int


class TrialExplanation(Schema):
    extraction: TableAudit | None = None
    trial: Trial
    validation: Literal["unreviewed"] = "unreviewed"
    # Keyed by contrast and visit, with an explicit review on each estimate.
    checks: dict[Key, dict[Key, VisitCheck]]
