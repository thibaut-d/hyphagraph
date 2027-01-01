"""Dossier prepared in the workshop: a question, its searches, studies and figures.

A person carries it in a file. It never feeds relations or inferences, and it holds
what was read, never what was computed.
"""
import re
from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, BeforeValidator, Field, StrictBool, model_validator

from app.schemas.base import Schema

Name = Annotated[str, Field(max_length=200)]
Key = Annotated[str, Field(min_length=1, max_length=200)]
Text = Annotated[str, Field(max_length=2000)]
# Strict: "12" or true in a file is a mistake to show, not a figure to guess.
Number = Annotated[float, Field(strict=True, allow_inf_nan=False, ge=-1e9, le=1e9)]


def _usable_spread(value: float) -> float:
    if value and value < 1e-9:
        raise ValueError("Spread must be 0 or at least 1e-9")
    return value


Spread = Annotated[Number, Field(ge=0), AfterValidator(_usable_spread)]


def _plain_day(value: object) -> object:
    """A number or a time would otherwise be turned into some other day."""
    if isinstance(value, str) and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value) or isinstance(value, (int, float)):
        raise ValueError("A day is written YYYY-MM-DD")
    return value


Day = Annotated[date, BeforeValidator(_plain_day)]


class Group(Schema):
    mean: Number | None
    spread: Spread | None
    size: Annotated[int, Field(strict=True, ge=1, le=1_000_000)] | None


class Start(Schema):
    mean: Number | None
    sd: Spread | None


class Figures(Schema):
    intervention: Group
    comparator: Group
    start: tuple[Start, Start] | None  # intervention, comparator
    spread_kind: Literal["sd", "se", "unknown"]
    high_means: Literal["better", "worse", "unknown"]
    counted: Literal["one_per_person", "several_per_person", "unknown"]
    adjusted: StrictBool | None
    measure: Text
    timepoint: Text
    document: Text
    location: Text
    note: Text


class Study(Schema):
    key: Key
    label: Name
    # Absent from dossiers exported before January 2027.
    title: Text = ""
    study_design: Name | None = None  # as recorded for the source: see utils/study_design.py
    pmid: Name | None
    doi: Name | None
    registry: Name | None
    source_id: UUID | None
    same_trial_as: Key | None  # key of another study
    reading: Literal["none", "title", "abstract", "full_text"]
    planned: Text
    reported: Text
    decision: Literal["pending", "included", "excluded"]
    reason: Text
    figures: Figures | None

    @model_validator(mode="after")
    def _explained(self):
        if self.decision == "excluded" and not self.reason.strip():
            raise ValueError("An excluded study needs a reason")
        return self


class Search(Schema):
    database: Name
    query: Annotated[str, Field(max_length=5000)]
    day: Day
    results: Annotated[int, Field(strict=True, ge=0, le=100_000_000)] | None


class Question(Schema):
    text: Text
    population: Text
    intervention: Text
    comparator: Text
    outcome: Text
    timepoint: Text


class Dossier(Schema):
    format: Literal["algiagraph-dossier"]
    version: Literal[1]
    kind: Literal["meta_analysis"]
    name: Name
    question: Question
    searches: Annotated[list[Search], Field(max_length=100)]
    studies: Annotated[list[Study], Field(max_length=200)]
    removed: Annotated[list[Key], Field(max_length=200)]  # left out of the calculation, still included
    method: Literal["hedges-dl-hk-1"]

    @model_validator(mode="after")
    def _consistent(self):
        studies = {study.key: study for study in self.studies}
        if len(studies) != len(self.studies):
            raise ValueError("Two studies have the same key")
        for study in self.studies:
            if study.same_trial_as is not None and (
                study.same_trial_as == study.key or study.same_trial_as not in studies
            ):
                raise ValueError(f"{study.key}: same_trial_as must name another study")
        for key in self.removed:
            if key not in studies or studies[key].decision != "included":
                raise ValueError(f"{key}: only an included study can be removed")
        return self
