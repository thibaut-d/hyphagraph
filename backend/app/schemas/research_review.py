"""The server derives authorship, shared evidence and timestamps."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StringConstraints

from app.schemas.base import Schema
from app.schemas.evidence_comparison import Impact, RecordedOpinion
from app.schemas.passage import Digest, PassageRead
from app.schemas.research_graph import GraphSnapshot, GraphVersion

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Action = Literal["revise", "ready"]
Entry = Literal["diagnosis", "treatment", "referral", "followup"]


class Submission(Schema):
    graph_id: UUID
    number: int = Field(ge=1)
    reviewer_id: UUID
    question: Text = Field(max_length=500)


class Decision(Schema):
    action: Action
    reason: Text = Field(max_length=2000)


class CardAssessment(Schema):
    draft: UUID
    verdict: Impact
    reason: Text = Field(max_length=1200)


class FieldCheck(Schema):
    token: Digest
    checked_relations: list[UUID] = Field(min_length=1)
    assessments: list[CardAssessment]


class DecisionCommand(Decision):
    field_check: FieldCheck | None = None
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


CardTextField = Literal["question", "scope", "wording", "limits"]


class Citation(Schema):
    relation: UUID
    field: Literal["wording", "limits"]


class CardText(Schema):
    question: Text = Field(max_length=240)
    scope: Text = Field(max_length=500)
    wording: Text = Field(max_length=1200)
    limits: Text = Field(max_length=900)


class CitedCardText(CardText):
    """Links to accepted private readings belong only to editorial revisions."""

    citations: list[Citation] = Field(default_factory=list)


class PriorCard(CitedCardText):
    id: UUID
    number: int
    review_id: UUID
    graph_version: int


class SourceFragment(Schema):
    row: str
    excerpt: str


class FieldReview(Schema):
    token: Digest
    fragments: dict[UUID, list[SourceFragment]]
    prior_cards: list[PriorCard]
    recorded: FieldCheck | None = None


class SaveCard(CitedCardText):
    ai_run_id: UUID | None = None
    action: Literal["save"]
    previous: UUID | None


class SubmitCard(Schema):
    action: Literal["submit"]
    draft_id: UUID


class DecideCard(Schema):
    action: Literal["revise", "approve"]
    human_confirmed: bool = Field(default=False, strict=True)
    draft_id: UUID
    reason: Text = Field(max_length=2000)


class PublishCard(Schema):
    action: Literal["publish"]
    entry: Entry
    draft_id: UUID
    replaces: UUID | None


class WithdrawCard(Schema):
    action: Literal["withdraw"]
    publication_id: UUID


CardCommand = Annotated[
    SaveCard | SubmitCard | DecideCard | PublishCard | WithdrawCard, Field(discriminator="action")
]
CardStage = Literal["private", "submitted", "revise", "approve"]


class EditorialRecord(DecideCard):
    actor_id: UUID | None
    created_at: datetime


class CardRevision(CitedCardText):
    qualification_current: bool = False
    suggested_entry: Entry | None = None
    ai_run_id: UUID | None = None
    ai_model: str | None = None
    ai_changed_fields: list[CardTextField] | None = None
    id: UUID
    number: int
    clearance_id: UUID
    author_id: UUID | None
    created_at: datetime
    submitted_at: datetime | None
    decision: EditorialRecord | None


class PublicationRef(Schema):
    id: UUID
    number: int
    entry: Entry


class PublishedEvidence(Schema):
    source: UUID
    source_revision: UUID
    relation: UUID
    revision: UUID
    direction: str | None
    passage: PassageRead | None


PublicationChange = Literal[CardTextField, "entry", "origin"]


class PriorPublication(Schema):
    """Public events only. No prior text, identity, version pointer or review details."""

    published_at: datetime
    changes_in_next: list[PublicationChange]


class PublishedCard(PublicationRef, CardText):
    topic: UUID | None
    published_at: datetime
    previous_publications: list[PriorPublication] = Field(default_factory=list)
    origin: Literal["ai", "author"]
    model: str | None
    validated_at: datetime | None
    evidence: list[PublishedEvidence]
    omitted: int
    omitted_directions: list[Literal["supports", "neutral", "contradicts", "conflict"]]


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
    publication: PublicationRef | None = None
    publishable: bool = False
    field_review: FieldReview | None = None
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
