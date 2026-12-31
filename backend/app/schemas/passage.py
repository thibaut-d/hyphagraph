"""Read-only, versioned references to independently located publication text."""

from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, PositiveInt, model_validator

from app.schemas.base import Schema

Digest = Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]


class ArticleCoordinate(Schema):
    """One exact paragraph span, whole table row or figure caption in a pinned JATS edition."""

    kind: Literal["paragraph", "row", "caption"]
    block: str = Field(pattern=r"^[A-Za-z0-9._:-]+$")
    position: PositiveInt
    column: PositiveInt | None = None
    label: str | None = None
    column_label: str | None = None
    preceding_label: str | None = None
    start: int = Field(ge=0)
    note_start: int = Field(ge=0)
    length: PositiveInt
    excerpt_sha256: Digest


class ArticleIndex(Schema):
    pmcid: str = Field(pattern=r"^PMC[1-9][0-9]{0,8}$")
    doi: str
    document_sha256: Digest
    title_sha256: Digest
    matches: dict[Digest, ArticleCoordinate]
    ambiguous: list[Digest]


class ArticleLocation(ArticleCoordinate):
    document_sha256: Digest
    excerpt: str


class ArticleCandidate(Schema):
    """AI-selected span in the original JATS, independent of the working note."""

    kind: Literal["row", "paragraph"]
    block: str = Field(pattern=r"^[A-Za-z0-9._:-]+$")
    position: PositiveInt
    column: None
    label: str | None = None
    preceding_label: str | None = None
    start: int = Field(ge=0)
    length: PositiveInt
    excerpt: str = Field(min_length=1, max_length=400)
    excerpt_sha256: Digest
    context_sha256: Digest
    document_sha256: Digest
    status: Literal["candidate"]
    model: str = Field(min_length=1)
    checked_on: date
    human_reviewed: Literal[False]


class ArticleCandidateEntry(Schema):
    """Immutable association of one selected JATS context with one recorded finding."""

    relation_id: UUID
    source_id: UUID
    relation_revision_id: UUID
    source_revision_id: UUID
    pmid: str = Field(pattern=r"^[1-9][0-9]{0,8}$")
    pmcid: str = Field(pattern=r"^PMC[1-9][0-9]{0,8}$")
    doi: str = Field(min_length=1)
    line: PositiveInt
    subject: str = Field(min_length=1)
    title_sha256: Digest
    finding_sha256: Digest
    context_start: int = Field(ge=0)
    context_length: PositiveInt
    candidate: ArticleCandidate

    @model_validator(mode="after")
    def check_span(self):
        point = self.candidate
        if (
            len(point.excerpt) != point.length
            or point.start < self.context_start
            or point.start + point.length > self.context_start + self.context_length
        ):
            raise ValueError("Invalid JATS candidate span")
        return self


class TranscriptionRef(Schema):
    """Pointer into an attributed working transcription, never a publisher quote."""

    pmid: str = Field(pattern=r"^[1-9][0-9]{0,8}$")
    pmcid: str | None = Field(default=None, pattern=r"^PMC[1-9][0-9]{0,8}$")
    source_revision_id: UUID
    relation_revision_id: UUID
    line: PositiveInt
    article: ArticleLocation | None = None
    article_candidate: ArticleCandidate | None = Field(default=None, exclude_if=lambda v: v is None)
    ambiguous: bool = False

    @model_validator(mode="after")
    def distinct_candidate(self):
        if self.article_candidate and (self.article or self.ambiguous or not self.pmcid):
            raise ValueError("A JATS candidate requires a distinct unambiguous transcription")
        return self


class AbstractMatch(Schema):
    """Location of the existing assertion in an imported PubMed abstract, without interpretation."""

    pmid: str = Field(pattern=r"^[1-9][0-9]{0,8}$")
    source_revision_id: UUID
    relation_revision_id: UUID
    abstract_sha256: Digest
    paragraph: PositiveInt
    start: int = Field(ge=0)
    end: PositiveInt


class PassageRecord(Schema):
    doi: str
    document_sha256: Digest
    block: str = Field(min_length=1)
    position: PositiveInt
    column: PositiveInt | None = None
    locator: str = Field(min_length=1)
    url: str = Field(pattern=r"^https://[^\s#]+#[^\s]+$")
    excerpt: str = Field(min_length=1, max_length=400)
    start: int = Field(ge=0)
    # A textual match and the interpretation of a study are distinct.
    assessment: Literal["located", "scope", "conflict"]
    note: dict[Literal["en", "fr"], str]

    @model_validator(mode="after")
    def check_locator(self):
        if self.url.split("#")[1] != self.block or not all(self.note.get(k) for k in ("en", "fr")):
            raise ValueError("Incomplete publication locator or assessment")
        return self


class PassageRead(PassageRecord):
    source_revision_id: UUID
    relation_revision_id: UUID


class PassageIndexEntry(Schema):
    finding_sha256: Digest
    publication_url: str
    title: str
    year: int
    passage: PassageRecord
