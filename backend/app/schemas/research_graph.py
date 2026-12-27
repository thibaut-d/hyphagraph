from datetime import datetime
from uuid import UUID

from pydantic import Field, field_validator

from app.schemas.base import Schema
from app.schemas.finding_request import Evidence
from app.schemas.finding_request import FindingRef as FindingRef


class SupportingLocation(Schema):
    label: str = Field(min_length=1, max_length=360, pattern=r"\S")
    block: str | None = Field(default=None, max_length=160, pattern=r"^[a-zA-Z0-9._:-]+$")


class LocatedReading(Schema):
    support: SupportingLocation | None = None


class SelectedReading(LocatedReading):
    evidence: Evidence
    wording: str
    request_id: UUID | None


class NewSelection(LocatedReading):
    name: str = Field(min_length=1, max_length=120, pattern=r"\S")


class ExistingSelection(LocatedReading):
    graph_id: UUID
    expected_version: int = Field(ge=1)


class SelectionWrite(Schema):
    pins: list[FindingRef] = Field(min_length=1)

    @field_validator("pins")
    @classmethod
    def unique_relations(cls, pins: list[FindingRef]) -> list[FindingRef]:
        if len({pin.relation for pin in pins}) != len(pins):
            raise ValueError("A relation can only appear once")
        return pins


class GraphCreate(SelectionWrite):
    entity_id: UUID
    name: str = Field(min_length=1, max_length=120)

    @field_validator("name")
    @classmethod
    def non_empty(cls, name: str) -> str:
        if not name.strip():
            raise ValueError("A name is required")
        return name.strip()


class GraphAppend(SelectionWrite):
    drop_readings: list[UUID] = Field(default_factory=list)
    expected_version: int = Field(ge=1)
    based_on: int = Field(ge=1)


class EvidenceChange(Schema):
    source_id: UUID
    previous: UUID | None
    current: UUID | None
    previous_date: datetime | None = None
    current_date: datetime | None = None
    title: str | None = None
    year: int | None = None
    selected: list[UUID] = Field(default_factory=list)
    omitted: list[UUID] = Field(default_factory=list)
    finding_changed: bool = False
    reselect: bool = False
    fields: list[str] = Field(default_factory=list)


class Reassess(Schema):
    expected_version: int = Field(ge=1)
    editions: dict[UUID, UUID | None] = Field(min_length=1)


class GraphVersion(Schema):
    changes: list[EvidenceChange] = Field(default_factory=list)
    can_reassess: bool = False
    graph_id: UUID
    entity_id: UUID
    name: str
    number: int
    based_on: int | None
    created_at: datetime
    count: int


class GraphSnapshot(GraphVersion):
    pins: list[FindingRef]
    readings: list[SelectedReading] = Field(default_factory=list)
