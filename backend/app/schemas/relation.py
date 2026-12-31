from datetime import datetime
from typing import List, Optional
from uuid import UUID

from pydantic import Field

from app.schemas.base import Schema
from app.schemas.common_types import I18nText, JsonObject, ScopeFilter
from app.schemas.passage import AbstractMatch, PassageRead, TranscriptionRef


class RoleRevisionWrite(Schema):
    """Schema for writing a role within a relation revision."""
    entity_id: UUID
    role_type: str
    weight: Optional[float] = None  # For computed relations
    coverage: Optional[float] = None  # For computed relations


class RoleRevisionRead(RoleRevisionWrite):
    """Schema for reading a role revision."""
    id: UUID
    relation_revision_id: UUID
    entity_slug: Optional[str] = None  # Resolved entity slug for display
    # Current labels, filled by the relation lists only. Keep other read payloads unchanged.
    display_names: I18nText = Field(default_factory=dict, exclude_if=lambda names: not names)
    disagreement: Optional[float] = None  # Per-role computed disagreement


class RelationWrite(Schema):
    """
    Schema for creating a new relation.

    Creates both the base Relation and its first RelationRevision.
    """
    source_id: UUID  # Immutable - relation always from one source
    kind: str
    direction: Optional[str] = None
    confidence: Optional[float] = None
    scope: Optional[ScopeFilter] = None  # Contextual qualifiers
    evidence_context: Optional[JsonObject] = None  # Source/evidence metadata
    notes: Optional[I18nText] = None  # i18n: {"en": "...", "fr": "..."}
    roles: List[RoleRevisionWrite]
    created_with_llm: Optional[str] = None


class RelationRevisionRead(Schema):
    """Schema for reading a relation revision."""
    id: UUID
    relation_id: UUID
    kind: Optional[str] = None
    direction: Optional[str] = None
    confidence: Optional[float] = None
    scope: Optional[ScopeFilter] = None
    evidence_context: Optional[JsonObject] = None
    notes: Optional[I18nText] = None
    created_with_llm: Optional[str] = None
    created_by_user_id: Optional[UUID] = None
    created_at: datetime
    is_current: bool
    status: str = "confirmed"
    llm_review_status: Optional[str] = None
    roles: List[RoleRevisionRead]


class RelationRead(Schema):
    """
    Schema for reading a relation with its current revision.

    Combines base relation + current revision for convenience.
    """
    id: UUID
    created_at: datetime
    updated_at: datetime  # created_at of the current revision
    source_id: UUID  # Immutable
    source_title: Optional[str] = None
    source_year: Optional[int] = None
    passage: PassageRead | None = None
    abstract_match: AbstractMatch | None = None
    transcription_ref: TranscriptionRef | None = None

    # Current revision data
    kind: Optional[str] = None
    direction: Optional[str] = None
    confidence: Optional[float] = None
    scope: Optional[ScopeFilter] = None
    evidence_context: Optional[JsonObject] = None
    notes: Optional[I18nText] = None
    created_with_llm: Optional[str] = None
    status: str = "confirmed"  # "draft" for LLM-created, "confirmed" for manually entered/reviewed
    llm_review_status: Optional[str] = None
    roles: List[RoleRevisionRead]


class RelationWithHistory(RelationRead):
    """Relation with full revision history."""
    revisions: List[RelationRevisionRead] = []
