"""Read models scoped to one publication on a submitted review."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, Field, StringConstraints

from app.schemas.base import Schema
from app.utils.datetime import utc

Impact = Literal["retain", "revise", "uncertain"]


class Opinion(Schema):
    graph: Impact
    card: Impact | None = None
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1200)]
    token: str = Field(pattern=r"^[a-f0-9]{64}$")


class FindingPair(Schema):
    relation: UUID
    previous: UUID
    current: UUID | None
    selected: bool


class Boundary(Schema):
    source: UUID
    previous: UUID
    current: UUID
    findings: list[FindingPair]
    draft: UUID | None


class RecordedOpinion(Opinion):
    actor_id: UUID | None
    created_at: Annotated[datetime, AfterValidator(utc)]
    boundary: Boundary


class Extraction(Schema):
    assertion: str | None
    measure: str | None
    timeframe: str | None
    direction: str | None
    statistic: str | None
    population: str | None
    comparator: str | None


class FindingDiff(FindingPair):
    before: Extraction | None
    after: Extraction | None
    matched_before: bool | None
    matched_after: bool | None


class ImportDiff(Schema):
    length: int | None
    changed_length: int
    excerpt: str


class EvidenceComparison(Schema):
    token: str
    boundary: Boundary
    before: ImportDiff
    after: ImportDiff
    findings: list[FindingDiff]
    opinion: RecordedOpinion | None
