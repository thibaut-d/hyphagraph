"""Commands never accept a client-supplied source, decision identity or graph."""

from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StringConstraints, field_validator

from app.schemas.base import Schema
from app.schemas.passage import Digest

Line = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class Meaning(Schema):
    wording: Line
    direction: Literal["supports", "contradicts", "uncertain", "insufficient_to_recommend"]
    scope: Line
    comparator: Line
    timeframe: Line
    uncertainty: Line


class ReuseCommand(Schema):
    relation: UUID
    fingerprint: Digest
    action: Literal["propose", "accept", "return", "exclude", "defer"]
    reason: Line
    meaning: Meaning | None = None


class Selection(Schema):
    mode: Literal["references", "statements"]
    relations: list[UUID] = Field(min_length=1, max_length=100)

    @field_validator("relations")
    @classmethod
    def unique(cls, value: list[UUID]) -> list[UUID]:
        if len(set(value)) != len(value):
            raise ValueError("Duplicate relation")
        return value


class Download(Selection):
    fingerprint: Digest
