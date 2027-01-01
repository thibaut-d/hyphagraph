from typing import Optional
from uuid import UUID

from pydantic import Field

from app.schemas.base import Schema
from app.schemas.common_types import ScopeFilter
from app.schemas.passage import PassageRead
from app.schemas.relation import RelationRead
from app.schemas.source import SourceRead


class ClaimParticipant(Schema):
    """An entity taking part in a claim, in a given role."""
    role_type: str
    entity_id: UUID
    entity_slug: Optional[str] = None
    display_names: dict[str, str] = {}  # language -> display name ("fr": "ISRS")


class ClaimQualifier(Schema):
    """Subgroup qualifier that is part of a claim's identity (from a split compound
    entity: "abdominal-pain" -> target pain, location "abdominal")."""
    role_type: str
    key: str  # timeframe | population | severity | setting | route | dosage | frequency | location
    value: str


class ClaimBreakdownItem(Schema):
    """One part of a roll-up claim: the read entity itself ("direct"), one of its
    subtypes ("subtype", entity), or a subgroup of it ("subgroup", qualifiers)."""
    component: str  # direct | subtype | subgroup
    entity_id: UUID
    entity_slug: Optional[str] = None
    display_names: dict[str, str] = {}
    qualifiers: list[ClaimQualifier] = []
    score: Optional[float] = Field(None, ge=-1.0, le=1.0)
    finding_count: int = 0
    source_count: int = 0
    supporting_count: int = 0
    contradicting_count: int = 0
    neutral_count: int = 0


class ClaimInference(Schema):
    """Aggregated evidence for one claim (relation kind + key participants), across sources.

    score: weighted mean of finding contributions (+1 supports, 0 null finding,
    -1 contradicts), weight = source trust × relation confidence. Context statements
    (background, methodology, hypothesis) are listed but weigh 0.
    """
    claim_id: str  # Stable id of the claim (hash of kind + key participants)
    kind: str
    participants: list[ClaimParticipant]
    comparators: list[ClaimParticipant] = []
    comparator_category: str = "unspecified"  # placebo | active | unspecified (part of the claim key)
    comparator_texts: list[str] = []  # comparator written as free text when no entity was linked ("usual care")
    qualifiers: list[ClaimQualifier] = []  # subgroup qualifiers, part of the claim key
    score: Optional[float] = Field(None, ge=-1.0, le=1.0)
    coverage: float = 0.0  # Sum of finding weights
    confidence: float = 0.0  # 1 - exp(-coverage), in [0, 1)
    disagreement: float = 0.0  # 0 = sources agree, 1 = they cancel out
    finding_count: int = 0
    context_count: int = 0
    source_count: int = 0
    supporting_count: int = 0
    contradicting_count: int = 0
    neutral_count: int = 0
    within_group_count: int = 0  # findings reporting a change inside one group (half weight)
    relation_ids: list[UUID] = []
    # Review overlap (inference/review_overlap.py): with an evidence synthesis, all reviews
    # make one weighted vote and primary studies after the most recent one vote on their own;
    # counted_studies = number of votes (0 when no study designs were loaded); lead = the
    # heaviest review; set_aside_* = earlier primary studies, assumed covered by the reviews.
    counted_studies: int = 0
    lead_source_id: Optional[UUID] = None
    lead_design: Optional[str] = None
    lead_year: Optional[int] = None
    set_aside_agreeing: int = 0
    set_aside_disagreeing: int = 0
    review_count: int = 0          # reviews pooled into one weighted vote
    reviews_agreeing: int = 0      # pooled reviews on the side of the pooled position
    reviews_disagreeing: int = 0
    contested: bool = False  # the pooled reviews diverge (review_overlap.py)
    # Roll-up claims only (InferenceRead.rollup_claims): the parts added up, each with its own score.
    breakdown: list[ClaimBreakdownItem] = []


class InferenceRead(Schema):
    entity_id: UUID
    relations_by_kind: dict[str, list[RelationRead]]
    # Language -> display name of every entity named in the relations, once per reading:
    # repeated on each role it would add about a tenth to the largest responses.
    entity_names: dict[UUID, dict[str, str]] = {}
    claim_inferences: list[ClaimInference] = []  # Aggregated evidence per claim
    # The entity read together with its subtypes (is-a hierarchy) and subgroups, summed
    # with a per-part breakdown. Served by GET /inferences/entity/{ref}/rollups (empty here).
    rollup_claims: list[ClaimInference] = []


class GraphRole(Schema):
    entity_id: UUID
    role_type: str
    entity_slug: str | None = None


class GraphEdge(Schema):
    id: UUID
    source_id: UUID
    roles: list[GraphRole]
    direction: str | None = None
    scope: ScopeFilter | None = None
    passage: PassageRead | None = None


class TopicGraphRead(Schema):
    """Navigation only. A compact edge cannot serve as documentary evidence."""
    entity_id: UUID
    snapshot: str
    claim_inferences: list[ClaimInference]
    relations_by_kind: dict[str, list[GraphEdge]]
    study_rows: list[RelationRead]


class GraphEvidenceRead(Schema):
    entity_id: UUID
    snapshot: str
    rows: list[RelationRead]


class EvidenceItemRead(RelationRead):
    source: SourceRead | None = None


class RelationKindSummaryRead(Schema):
    kind: str
    relation_count: int
    average_confidence: float
    supporting_count: int
    contradicting_count: int
    neutral_count: int


class DisagreementGroupRead(Schema):
    kind: str
    supporting: list[EvidenceItemRead]
    contradicting: list[EvidenceItemRead]
    confidence: float


class InferenceStatsRead(Schema):
    total_relations: int
    unique_sources_count: int
    average_confidence: float
    confidence_count: int
    high_confidence_count: int
    low_confidence_count: int
    contradiction_count: int
    relation_type_count: int


class InferenceDetailRead(InferenceRead):
    stats: InferenceStatsRead
    relation_kind_summaries: list[RelationKindSummaryRead]
    evidence_items: list[EvidenceItemRead]
    disagreement_groups: list[DisagreementGroupRead]


class EntityAISynthesisRequest(Schema):
    user_language: str = Field("en", min_length=2, max_length=8)
    scope_filter: ScopeFilter | None = None


class EntityAISynthesisRead(Schema):
    entity_id: UUID
    entity_slug: str
    synthesis: str
    key_points: list[str] = []
    limitations: list[str] = []
    evidence_note: str
    general_knowledge_note: str | None = None
    source_relation_count: int
    source_count: int
    generated_with_llm: str
    token_usage: dict[str, int] = {}


class DomainClaim(Schema):
    """Treatment findings on one outcome domain (TODO-outcome-domains.md, DOM-3): every
    outcome counted in the domain (aspect or instrument) is read together, one vote per
    study. A study whose outcomes in the domain disagree casts a mixed vote (the mean of
    its distinct directions) and is counted in mixed_studies."""
    claim_id: str
    domain_key: str
    domain_labels: dict[str, str] = {}
    kind: str
    participants: list[ClaimParticipant]  # key roles except the outcome (agent, condition)
    qualifiers: list[ClaimQualifier] = []  # subgroup of the claim (adverse events: severity serious)
    comparators: list[ClaimParticipant] = []
    comparator_category: str = "unspecified"
    comparator_texts: list[str] = []
    score: Optional[float] = Field(None, ge=-1.0, le=1.0)
    coverage: float = 0.0
    confidence: float = 0.0
    disagreement: float = 0.0
    finding_count: int = 0
    within_group_count: int = 0  # findings reporting a change inside one group (half weight)
    source_count: int = 0
    supporting_studies: int = 0
    contradicting_studies: int = 0
    neutral_studies: int = 0
    mixed_studies: int = 0
    # Review overlap: with an evidence synthesis, only the most recent one (the lead) and
    # later primary studies vote; the other sources are set aside (agreeing or not).
    counted_studies: int = 0
    lead_source_id: Optional[UUID] = None
    lead_design: Optional[str] = None
    lead_year: Optional[int] = None
    set_aside_agreeing: int = 0
    set_aside_disagreeing: int = 0
    review_count: int = 0          # reviews pooled into one weighted vote
    reviews_agreeing: int = 0      # pooled reviews on the side of the pooled position
    reviews_disagreeing: int = 0
    contested: bool = False  # the pooled reviews diverge (review_overlap.py)
    breakdown: list[ClaimBreakdownItem] = []  # one item per outcome (component aspect | instrument | harm)
    relation_ids: list[UUID] = []


class CompositeClaim(Schema):
    """A claim on a composite outcome (FIQ, quality of life): shown with the domains it
    covers, never counted in them."""
    claim: ClaimInference
    covers: list[str]


class DomainReadingRead(Schema):
    domains: list[DomainClaim] = []
    composites: list[CompositeClaim] = []
