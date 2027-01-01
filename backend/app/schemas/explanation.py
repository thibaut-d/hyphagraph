"""
Schemas for explainability API responses.

Provides detailed explanations of computed inferences,
including source chain, confidence breakdown, and contradictions.
"""

from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List
from uuid import UUID

from app.schemas.common_types import ScopeFilter
from app.schemas.inference import ClaimInference


class SourceContribution(BaseModel):
    """Details of a single source's contribution to the inference."""

    # Source metadata
    source_id: UUID
    source_title: str
    source_authors: Optional[List[str]] = None
    source_year: Optional[int] = None
    source_kind: str
    source_trust: Optional[float] = None
    source_url: str

    # Relation metadata
    relation_id: UUID
    relation_kind: str
    relation_direction: str
    relation_confidence: float
    relation_scope: Optional[ScopeFilter] = None
    relation_assertion: Optional[str] = Field(
        None,
        description="The assertion recorded from the source (evidence_context.assertion_text)",
    )
    relation_notes: Optional[dict[str, str]] = Field(
        None,
        description="Extraction notes on the relation (i18n keyed): method, caveats",
    )

    # Contribution analysis
    statement_kind: str = Field(
        "finding",
        description="finding | background | methodology | hypothesis (only findings count)",
    )
    within_group: bool = Field(
        False,
        description="The finding reports a change inside one group (before/after), not a comparison: half weight",
    )
    evidence_weight: float = Field(
        0.0,
        description="Weight in the claim score: source trust × relation confidence (0 for context statements)",
    )
    contribution_percentage: float = Field(
        ...,
        description="Percentage of the claim's total evidence weight this relation carries",
    )

    model_config = ConfigDict(from_attributes=True)


class ContradictionDetail(BaseModel):
    """Details about contradictory evidence."""

    supporting_sources: List[SourceContribution] = Field(
        default_factory=list,
        description="Sources that support the positive inference",
    )
    contradicting_sources: List[SourceContribution] = Field(
        default_factory=list,
        description="Sources that contradict (oppose) the inference",
    )
    disagreement_score: float = Field(
        ...,
        description="Measure of disagreement between sources (0-1)",
    )

    model_config = ConfigDict(from_attributes=True)


class ConfidenceFactor(BaseModel):
    """Breakdown of confidence contributors."""

    factor: str = Field(
        ...,
        description="Name of the confidence factor (e.g., 'coverage', 'trust')",
    )
    value: float = Field(
        ...,
        description="Numerical value of this factor",
    )
    explanation: str = Field(
        ...,
        description="Human-readable explanation of what this factor means",
    )

    model_config = ConfigDict(from_attributes=True)


class SummaryData(BaseModel):
    """
    Structured data for generating a localised inference summary.

    The frontend assembles natural-language prose from these keys using i18n,
    avoiding hardcoded English in the API response.
    """

    source_count: int = Field(..., description="Number of contributing sources")
    score: Optional[float] = Field(None, description="Inference score in [-1, 1]")
    direction: str = Field(
        ...,
        description=(
            "Effect direction key: 'strong_positive' | 'weak_positive' | 'neutral' "
            "| 'weak_negative' | 'strong_negative' | 'none'"
        ),
    )
    confidence_level: str = Field(
        ...,
        description="Confidence tier key: 'high' | 'moderate' | 'low'",
    )
    confidence_pct: int = Field(..., description="Confidence as an integer percentage (0–100)")
    disagreement_level: str = Field(
        ...,
        description="Contradiction tier key: 'significant' | 'some' | 'none'",
    )
    claim_kind: str = Field(..., description="Relation kind of the explained claim")

    model_config = ConfigDict(from_attributes=True)


class ExplanationRead(BaseModel):
    """Comprehensive explanation of a computed inference."""

    # Core inference data
    entity_id: UUID
    claim: ClaimInference
    score: Optional[float] = Field(
        None,
        description="Normalized inference score in [-1, 1]",
    )
    confidence: float = Field(
        ...,
        description="Confidence in the inference (0-1)",
    )
    disagreement: float = Field(
        ...,
        description="Measure of source contradiction (0-1)",
    )

    # Explanation components
    summary: SummaryData = Field(
        ...,
        description="Structured data for composing a localised summary in the frontend",
    )
    confidence_factors: List[ConfidenceFactor] = Field(
        default_factory=list,
        description="Breakdown of what contributes to the confidence score",
    )
    contradictions: Optional[ContradictionDetail] = Field(
        None,
        description="Details about contradictory evidence, if any",
    )
    source_chain: List[SourceContribution] = Field(
        default_factory=list,
        description="Full source chain with provenance information",
    )
    scope_filter: Optional[ScopeFilter] = Field(
        None,
        description="Scope filter applied to this explanation",
    )

    model_config = ConfigDict(from_attributes=True)
