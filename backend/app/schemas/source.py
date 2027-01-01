from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import Field, field_validator

from app.llm.schemas import ExtractedEntity, ExtractedRelation
from app.schemas.base import Schema
from app.schemas.common_types import I18nText, JsonObject


class SourceWrite(Schema):
    """
    Schema for creating a new source.

    Creates both the base Source and its first SourceRevision.
    """
    kind: str
    title: str
    authors: Optional[List[str]] = None
    year: Optional[int] = None
    origin: Optional[str] = None
    url: str
    trust_level: Optional[float] = None
    calculated_trust_level: Optional[float] = None
    summary: Optional[I18nText] = None  # i18n: {"en": "...", "fr": "..."}
    source_metadata: Optional[JsonObject] = None  # doi, pubmed_id, etc.
    created_with_llm: Optional[str] = None

    @field_validator('authors', 'summary', 'source_metadata', mode='before')
    @classmethod
    def convert_null_string_to_none(cls, value: object) -> object:
        """Convert string 'null' to None for JSON fields."""
        if value == 'null' or value == 'undefined':
            return None
        return value

    @field_validator("trust_level")
    @classmethod
    def validate_trust_level_bounds(cls, value: float | None) -> float | None:
        if value is None:
            return None
        if not 0 <= value <= 1:
            raise ValueError("trust_level must be between 0 and 1")
        return value


class SourceRevisionRead(Schema):
    """Schema for reading a source revision."""
    id: UUID
    source_id: UUID
    kind: str
    title: str
    authors: Optional[List[str]] = None
    year: Optional[int] = None
    origin: Optional[str] = None
    url: str
    trust_level: Optional[float] = None
    summary: Optional[I18nText] = None
    source_metadata: Optional[JsonObject] = None
    created_with_llm: Optional[str] = None
    created_by_user_id: Optional[UUID] = None
    created_at: datetime
    is_current: bool
    status: str = "confirmed"
    llm_review_status: Optional[str] = None


class PublicationNotice(Schema):
    """What the journal published about the study since (utils/publication_notices.py)."""
    status: Literal["retracted", "withdrawn", "concern"]
    pmid: str | None = None
    reference: str | None = None


class SourceRead(Schema):
    """
    Schema for reading a source with its current revision.

    Combines base source + current revision for convenience.
    """
    id: UUID
    created_at: datetime

    # Current revision data
    kind: str
    title: str
    authors: Optional[List[str]] = None
    year: Optional[int] = None
    origin: Optional[str] = None
    url: str
    trust_level: Optional[float] = None
    summary: Optional[I18nText] = None
    source_metadata: Optional[JsonObject] = None
    created_with_llm: Optional[str] = None
    created_by_user_id: Optional[UUID] = None
    status: str = "confirmed"
    llm_review_status: Optional[str] = None
    document_format: Optional[str] = None
    document_file_name: Optional[str] = None
    document_extracted_at: Optional[datetime] = None
    graph_usage_count: int = 0
    publication_notice: PublicationNotice | None = None


class SourceWithHistory(SourceRead):
    """Source with full revision history."""
    revisions: List[SourceRevisionRead] = []


# =============================================================================
# Metadata Extraction Schemas (for autofill)
# =============================================================================

class SourceMetadataSuggestion(Schema):
    """
    Suggested metadata extracted from a URL for autofilling source creation form.

    All fields are optional suggestions that the user can review and edit.
    """
    url: str
    title: Optional[str] = None
    authors: Optional[List[str]] = None
    year: Optional[int] = None
    origin: Optional[str] = None  # journal, publisher, platform
    kind: Optional[str] = None  # article, website, video, etc.
    trust_level: Optional[float] = None  # Calculated quality score (0.0-1.0)
    summary: Optional[I18nText] = None
    source_metadata: Optional[JsonObject] = None  # pmid, doi, etc.


# =============================================================================
# Document Upload Schemas
# =============================================================================

class DocumentUploadResponse(Schema):
    """Response schema for document upload endpoint."""
    source_id: UUID
    document_text_preview: str  # First 500 chars
    document_format: str  # pdf, txt, etc.
    character_count: int
    truncated: bool
    warnings: List[str] = []


class EntityLinkMatch(Schema):
    """Match between extracted entity and existing entity."""
    extracted_slug: str
    matched_entity_id: Optional[UUID] = None
    matched_entity_slug: Optional[str] = None
    confidence: float  # 0.0 - 1.0
    match_type: str  # "exact", "synonym", "similar", "none"


class DocumentExtractionPreview(Schema):
    """Preview of extracted entities and relations from document."""
    source_id: UUID
    entities: List[ExtractedEntity]
    relations: List[ExtractedRelation]
    entity_count: int
    relation_count: int
    link_suggestions: List[EntityLinkMatch]
    # Review system metadata (optional)
    needs_review_count: Optional[int] = None
    auto_verified_count: Optional[int] = None
    avg_validation_score: Optional[float] = None


class SaveExtractionRequest(Schema):
    """Request to save user-approved extracted data."""
    expected_source_revision: UUID | None = None
    entities_to_create: List[ExtractedEntity]  # User-approved entities
    entity_links: dict[str, UUID]  # extracted_slug -> existing_entity_id (Pydantic coerces UUID strings)
    relations_to_create: List[ExtractedRelation]
    user_language: str = Field("en", pattern=r"^[a-z]{2}$")
    # Note: source_id is in URL path, not needed in body


class SkippedRelationDetail(Schema):
    """Visible details for a relation that could not be reconciled after save."""

    extraction_id: UUID
    relation_type: str | None = None
    text_span: str | None = None
    error: str


class SaveExtractionResult(Schema):
    """Result of saving extracted data."""
    entities_created: int
    entities_linked: int
    relations_created: int
    created_entity_ids: List[UUID]
    created_relation_ids: List[UUID]
    warnings: List[str] = []
    skipped_relations: List[SkippedRelationDetail] = []
