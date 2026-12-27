"""The server derives authorship, shared evidence and timestamps."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StringConstraints

from app.schemas.base import Schema
from app.schemas.evidence_comparison import RecordedOpinion
from app.schemas.passage import PassageRead
from app.schemas.research_graph import GraphSnapshot, GraphVersion

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Action = Literal["revise", "ready"]


class Submission(Schema):
    graph_id: UUID
    number: int = Field(ge=1)
    reviewer_id: UUID
    question: Text = Field(max_length=500)


class Decision(Schema):
    action: Action
    reason: Text = Field(max_length=2000)


class DecisionCommand(Decision):
    accept_fields: list[UUID] = Field(default_factory=list)
    accept_readings: list[UUID] = Field(default_factory=list)
    accept_correction_for: UUID | None = None


class ProposedReading(Schema):
    relation: UUID
    wording: Text = Field(max_length=1000)


class Resubmission(Schema):
    items: list[ProposedReading] = Field(min_length=1)


class CorrectedReading(ProposedReading):
    original: str
    passage: PassageRead


class Correction(Schema):
    parent_id: UUID
    items: list[CorrectedReading] = Field(min_length=1)


class RecordedDecision(Decision):
    actor_id: UUID | None
    created_at: datetime


class Citation(Schema):
    relation: UUID
    field: Literal["wording", "limits"]


class CardText(Schema):
    citations: list[Citation] = Field(default_factory=list)
    question: Text = Field(max_length=240)
    scope: Text = Field(max_length=500)
    wording: Text = Field(max_length=1200)
    limits: Text = Field(max_length=900)


class SaveCard(CardText):
    action: Literal["save"]
    previous: UUID | None


class SubmitCard(Schema):
    action: Literal["submit"]
    draft_id: UUID


class DecideCard(Schema):
    action: Literal["revise", "approve"]
    draft_id: UUID
    reason: Text = Field(max_length=2000)


CardCommand = Annotated[SaveCard | SubmitCard | DecideCard, Field(discriminator="action")]
CardStage = Literal["private", "submitted", "revise", "approve"]


class EditorialRecord(DecideCard):
    actor_id: UUID | None
    created_at: datetime


class CardRevision(CardText):
    id: UUID
    number: int
    clearance_id: UUID
    author_id: UUID | None
    created_at: datetime
    submitted_at: datetime | None
    decision: EditorialRecord | None


class ReviewEntry(Schema):
    has_card: bool = False
    reuse_pending: int = 0
    card_stage: CardStage | None = None
    id: UUID
    version: GraphVersion
    received: bool
    question: str
    submitted_at: datetime
    action: Action | None


class ReviewDetail(ReviewEntry):
    opinions: list[RecordedOpinion] = Field(default_factory=list)
    version: GraphSnapshot
    author_id: UUID | None
    reviewer_id: UUID | None
    decision: RecordedDecision | None
    changed: bool
    passage_hold: bool = False
    correction: Correction | None = None
    resubmitted_id: UUID | None = None
    can_correct: bool = False
    cards: list[CardRevision] = Field(default_factory=list)
