"""Only the server can bind generated sentences to saved graph relations."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.base import Schema
from app.schemas.research_review import CardText, PublicationRef, Text
from app.schemas.source import DocumentExtractionPreview


class PrepareQuestion(Schema):
    question: Text = Field(max_length=240)
    language: Literal["fr", "en"]


class PublicationQuestion(PrepareQuestion):
    fingerprint: str = Field(pattern=r"^[a-f0-9]{64}$")
    topic: UUID


class GuidanceQuestion(PrepareQuestion):
    fingerprint: str = Field(pattern=r"^[a-f0-9]{64}$")
    relations: list[UUID] = Field(min_length=1, max_length=8)


class GuidanceSource(Schema):
    id: UUID
    title: str
    edition: str


class GuidanceItem(Schema):
    relation: UUID
    locator: str
    excerpt: str
    url: str


class GuidancePlan(Schema):
    publication: PublicationRef | None = None
    correction: str | None = None
    items: list[GuidanceItem]
    selected: list[UUID] = Field(default_factory=list)
    latest: "Preparation | None" = None


class TopicChoice(Schema):
    id: UUID
    label: str
    count: int


class PublicationPlan(Schema):
    title: str
    guidance: GuidancePlan | None = None
    extract_revision: UUID | None = None
    extract_kind: Literal["abstract", "pdf", "txt", "web"] | None = None
    can_attach: bool = False
    documents: int = 0
    fingerprint: str
    topics: list[TopicChoice]
    missing: int
    conflicts: int
    passages: int
    abstracts: int


class ExtractionPreview(Schema):
    preview: DocumentExtractionPreview
    omitted: int


class Sentence(Schema):
    index: int = Field(strict=True, ge=1)
    wording: Text = Field(max_length=500)
    quote: Text = Field(min_length=12, max_length=400)
    condition: Text | None = Field(default=None, max_length=200)
    alternative: Text | None = Field(default=None, max_length=200)


class Generated(Schema):
    entry: Literal["diagnosis", "treatment", "referral", "followup"]
    scope: Text = Field(max_length=500)
    limits: Text = Field(max_length=900)
    findings: list[Sentence] = Field(min_length=1)


class DocumentSpan(Schema):
    """Zero-based Unicode offsets in stored text, a normalized HAS page or an indexed PMC block."""

    kind: Literal["pdf", "txt", "web", "pmc", "has"]
    sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    start: int = Field(ge=0)
    end: int = Field(gt=0)
    excerpt: str


class Citation(Sentence):
    origin: Literal["passage", "abstract", "document"] = "passage"
    document: DocumentSpan | None = None
    excerpt: str | None = None
    scope_note: str | None = None
    relation: UUID
    revision: UUID
    source: UUID
    source_revision: UUID
    locator: str
    url: str


class Proposal(Schema):
    entry: Literal["diagnosis", "treatment", "referral", "followup"]
    card: CardText
    citations: list[Citation]


class Preparation(Schema):
    abstract_only: bool = False
    document_only: bool = False
    issue: Literal["conflict", "missing", "changed", "unsupported", "size"] | None = None
    omitted: int = 0
    run_id: UUID | None = None
    created_at: datetime | None = None
    model: str | None = None
    question: str | None = None
    proposal: Proposal | None = None
