"""Read-only, versioned references to independently located publication text."""

from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, PositiveInt, model_validator

from app.schemas.base import Schema

Digest = Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]


class TranscriptionRef(Schema):
    """Pointer into an attributed working transcription, never a publisher quote."""

    pmid: str = Field(pattern=r"^[1-9][0-9]{0,8}$")
    pmcid: str | None = Field(default=None, pattern=r"^PMC[1-9][0-9]{0,8}$")
    source_revision_id: UUID
    relation_revision_id: UUID
    line: PositiveInt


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
