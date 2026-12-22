"""Server-owned evidence rules, frozen observations and scoped reading contracts."""

from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import AwareDatetime, Field, model_validator

from app.schemas.workbench import Assertion, Digest, Positive
from app.schemas.workbench_domain import Contract, Identifier, Text, unique

Probability = Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]
ReadingArm = Literal["H0", "A0"]


class Authority(Contract):
    issuer: Text
    jurisdiction: Text
    grades: tuple[Text, ...]
    exception_grades: tuple[Text, ...] = ()


class Rules(Contract):
    version: Text
    domain_id: Identifier
    domain_version: Text
    broad_scope: Identifier
    strict_scope: Identifier
    authorities: tuple[Authority, ...]
    accepted_certainty: tuple[Text, ...]
    minimum_studies: int = Field(ge=2, strict=True)

    @model_validator(mode="after")
    def distinct_scopes(self) -> Self:
        if self.broad_scope == self.strict_scope:
            raise ValueError("ambiguous evidence scope")
        if len({(a.issuer, a.jurisdiction) for a in self.authorities}) != len(self.authorities):
            raise ValueError("duplicate authority")
        for a in self.authorities:
            unique((*a.grades, *a.exception_grades), "grade")
        return self


class ReviewMethods(Contract):
    systematic_search: bool | None = None
    risk_of_bias: bool | None = None
    grade: bool | None = None
    meta_analysis: bool | None = None
    n_studies: Positive | None = None


class Evidence(Contract):
    """Design of this particular finding, even inside another study's report."""

    design: Literal["trial", "meta_analysis", "systematic_review"]
    year: Positive | None
    trust: Probability
    confidence: Probability
    studies: tuple[Identifier, ...]
    membership_complete: bool
    certainty: Text | None = None
    methods: ReviewMethods | None = None
    methods_approved: bool = False
    guidance: Identifier | None = None

    @model_validator(mode="after")
    def membership(self) -> Self:
        unique(self.studies, "study")
        if self.membership_complete and not self.studies:
            raise ValueError("empty complete membership")
        if self.design == "trial" and len(self.studies) > 1:
            raise ValueError("multiple studies for a primary result")
        return self


class Assessment(Contract):
    revision_id: Identifier
    reason: Text
    status: Literal["draft", "current", "superseded", "withdrawn"]
    verified: bool = False
    context_matched: bool = False
    approved: bool = False
    exception_authorization: Identifier | None = None
    critical_conflict: bool = False
    requires: tuple[Identifier, ...] = ()
    evidence: Evidence | None = None


class PolicyInput(Contract):
    snapshot_id: UUID
    rules: Rules
    assessments: tuple[Assessment, ...]
    withdrawn_documents: tuple[Identifier, ...] = ()

    @model_validator(mode="after")
    def unambiguous(self) -> Self:
        unique((a.revision_id for a in self.assessments), "assessment")
        unique(self.withdrawn_documents, "withdrawn document")
        return self


class StoredPolicy(Contract):
    calculation: Text
    inputs: PolicyInput


class Decision(Contract):
    revision_id: Identifier
    status: Literal["include", "exclude", "hold"]
    reason: Text
    dependencies: tuple[Identifier, ...]
    blocked_by: tuple[Identifier, ...] = ()


class Member(Contract):
    assertion: Assertion
    documents: tuple[Identifier, ...]
    dependencies: tuple[Identifier, ...]
    status: Text
    admission: Text
    exception_authorization: Identifier | None
    verified: bool
    approved: bool
    evidence: Evidence | None


class Contribution(Contract):
    revision_id: Identifier
    vote_group: Text
    direction: Text
    contribution: float
    vote_position: float
    raw_weight: float
    effective_weight: float
    within_group: bool
    repeated: bool
    treatment: Literal["direct", "pooled", "set_aside", "zero_weight"]


class Estimate(Contract):
    scope_id: Identifier
    outcome: Identifier
    source_ids: tuple[Identifier, ...]
    study_ids: tuple[Identifier, ...]
    shared_studies: tuple[Identifier, ...]
    incomplete_membership: bool
    score: float | None
    denominator: float
    disagreement: float
    opposing_directions: bool
    contested_pool: bool
    votes: tuple[tuple[float, float], ...]
    contributions: tuple[Contribution, ...]


class Projection(Contract):
    key: Digest
    snapshot_id: UUID
    number: Positive
    policy_version: Text
    calculation_version: Text
    evidence_scope: Identifier
    members: tuple[Member, ...]
    estimates: tuple[Estimate, ...]


class Reading(Contract):
    projection: Projection
    decisions: tuple[Decision, ...]
    inputs: PolicyInput
    reviewer_id: UUID | None
    recorded_at: AwareDatetime
    warning: Literal["superseded"] | None = None
