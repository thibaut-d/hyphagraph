"""What is new on a subject: recent publications, and readings whose direction changed."""
from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BeforeValidator, Field

from app.schemas.base import Schema
from app.schemas.source import PublicationNotice

# A query string holds text, which Literal alone would refuse.
WatchPeriod = Annotated[Literal[1, 3, 6, 12, 24], BeforeValidator(int)]
WatchLink = Literal["any", "all"]
WatchDesign = Literal["meta_analysis", "systematic_review", "review", "trial", "guideline", "other"]


class WatchSubject(Schema):
    id: UUID
    slug: str
    display_names: dict[str, str] = {}


class WatchChosenSubject(WatchSubject):
    narrower: list[WatchSubject] = Field([], description="Its subtypes, whether or not they are included")


class WatchSubjectOption(WatchSubject):
    category: dict[str, str] | None = None
    matched: str | None = Field(None, description="Other name that matched, when no displayed name did")
    recent_count: int = Field(..., description="Publications of the last 24 months with a finding on it or a subtype")


class WatchParticipant(Schema):
    entity_id: UUID
    role_type: str
    entity_slug: str | None = None
    display_names: dict[str, str] = {}


class WatchSource(Schema):
    id: UUID
    title: str
    year: int | None = None
    journal: str | None = None
    study_design: str | None = None
    pubmed_date: date | None = None
    publication_notice: PublicationNotice | None = None


class WatchFinding(Schema):
    """Relations of one source that state the same thing, with every direction kept."""

    kind: str | None = None
    participants: list[WatchParticipant]
    directions: dict[str, int]
    relation_ids: list[UUID]


class WatchPublication(Schema):
    source: WatchSource
    findings: list[WatchFinding]


class WatchChange(Schema):
    relation_id: UUID
    kind: str | None = None
    participants: list[WatchParticipant]
    previous_direction: str
    direction: str
    changed_at: datetime


class WatchReading(Schema):
    source: WatchSource
    changes: list[WatchChange]


class WatchPublications(Schema):
    subjects: list[WatchChosenSubject]
    since: date
    items: list[WatchPublication]
    total: int = Field(..., description="Publications matching, over all pages")
    limit: int
    offset: int


class WatchReadings(Schema):
    subjects: list[WatchChosenSubject]
    since: date
    items: list[WatchReading]
    total: int = Field(..., description="Sources matching, over all pages")
    change_total: int = Field(..., description="Changed readings, over all pages")
    limit: int
    offset: int
