"""Question text is an author's private annotation, never a finding."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import Field, StringConstraints, model_validator

from app.schemas.base import Schema
from app.schemas.passage import PassageRead
from app.schemas.research_graph import FindingRef, GraphSnapshot

Wording = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class Ask(Schema):
    entity_id: UUID
    pins: tuple[FindingRef, FindingRef]
    via: UUID
    text: Wording
    focus: str | None = Field(
        default=None, max_length=300, pattern=r"^(pmid:[1-9]\d*|doi:10\.\d{4,9}/\S+)$"
    )
    graph_id: UUID | None = None
    number: int | None = Field(default=None, ge=1)
    name: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
        | None
    ) = None

    @model_validator(mode="after")
    def check_target(self):
        if self.pins[0].relation == self.pins[1].relation:
            raise ValueError("Choose distinct findings")
        if (self.graph_id is None) != (self.number is None) or (self.name is None) == (
            self.graph_id is None
        ):
            raise ValueError("Choose a saved version or a new graph")
        return self


class Reword(Schema):
    text: Wording


class Anchor(Schema):
    pin: FindingRef
    source_revision: UUID
    title: str
    url: str | None
    year: int | None
    passage: PassageRead | None


class Question(Schema):
    id: UUID
    previous_id: UUID | None
    number: int
    created_at: datetime
    text: str
    via: UUID
    focus: str | None
    evidence: tuple[Anchor, Anchor]
    changed: bool


class CreatedQuestion(Schema):
    question: Question
    graph: GraphSnapshot
