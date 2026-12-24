from datetime import datetime
from uuid import UUID

from pydantic import Field, field_validator

from app.schemas.base import Schema


class FindingRef(Schema):
    claim: str = Field(pattern=r"^[a-f0-9]{16}$")
    relation: UUID
    source: UUID
    revision: UUID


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
    expected_version: int = Field(ge=1)
    based_on: int = Field(ge=1)


class GraphVersion(Schema):
    graph_id: UUID
    entity_id: UUID
    name: str
    number: int
    based_on: int | None
    created_at: datetime
    count: int


class GraphSnapshot(GraphVersion):
    pins: list[FindingRef]
