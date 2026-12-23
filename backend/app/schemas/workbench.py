"""Opt-in documentary drafts. Nothing here extends an ordinary relation or an extraction response."""

from __future__ import annotations

from typing import Annotated, Literal, Self

from pydantic import AwareDatetime, Field, model_validator

from app.schemas.workbench_domain import Contract, Identifier, Number, Text, unique

Digest = Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]
Index = Annotated[int, Field(ge=0, strict=True)]
Positive = Annotated[int, Field(gt=0, strict=True)]


class Document(Contract):
    revision_id: Identifier
    document_digest: Digest
    language: Text
    issuer: Text
    jurisdiction: Text
    representation_id: Identifier
    text_digest: Digest
    normalized_text: Text


class Passage(Contract):
    kind: Literal["text"]
    start: Index
    end: Positive
    excerpt: Text

    @model_validator(mode="after")
    def check_range(self) -> Self:
        if self.end - self.start != len(self.excerpt):
            raise ValueError("invalid passage offsets")
        return self


class TableCell(Contract):
    kind: Literal["table"]
    row: Positive
    column: Positive
    headers: tuple[Text, ...] = Field(min_length=1)
    unit: Identifier
    value: Text


class DiagramBranch(Contract):
    kind: Literal["diagram"]
    # Pixel coordinates in the pinned representation.
    left: Index
    top: Index
    width: Positive
    height: Positive
    label: Text
    start_node: Identifier
    end_node: Identifier


class Anchor(Contract):
    id: Identifier
    document_revision_id: Identifier
    document_digest: Digest
    representation_id: Identifier
    text_digest: Digest
    page: Positive
    section: Text
    original_locator: Text
    location: Annotated[Passage | TableCell | DiagramBranch, Field(discriminator="kind")]


class Condition(Contract):
    op: Literal["condition"]
    concept: Identifier


class Reference(Contract):
    op: Literal["reference"]
    revision_id: Identifier


class GuardState(Contract):
    op: Literal["state"]
    value: Literal["unknown", "not_stated", "false", "inapplicable"]


class Group(Contract):
    op: Literal["all_of", "any_of"]
    terms: tuple[Guard, ...] = Field(min_length=2)


class Negation(Contract):
    op: Literal["not"]
    term: Guard


Guard = Annotated[Condition | Reference | GuardState | Group | Negation, Field(discriminator="op")]
Group.model_rebuild()
Negation.model_rebuild()


class Option(Contract):
    id: Identifier
    destination: Identifier


class Choices(Contract):
    operator: Literal["any_of", "all_of"]
    options: tuple[Option, ...] = Field(min_length=2)
    selection_context: Identifier
    # Exclusive choice requires its own supporting passage in this revision.
    exclusivity_anchor_id: Identifier | None = None

    @model_validator(mode="after")
    def check_choices(self) -> Self:
        unique((o.id for o in self.options), "option")
        if self.exclusivity_anchor_id and self.operator != "any_of":
            raise ValueError("exclusive selection requires alternatives")
        return self


class Binding(Contract):
    revision_id: Identifier
    option_ids: tuple[Identifier, ...] = Field(min_length=1)


class Participant(Contract):
    role: Identifier
    concept: Identifier


class Category(Contract):
    kind: Literal["category"]
    dimension: Identifier
    concept: Identifier


class Quantity(Contract):
    kind: Literal["quantity"]
    dimension: Identifier
    value: Number
    unit: Identifier


class Unresolved(Contract):
    kind: Literal["unresolved"]
    dimension: Identifier
    reason: Literal["unknown", "not_stated", "inapplicable"]


Qualifier = Annotated[Category | Quantity | Unresolved, Field(discriminator="kind")]


class Revision(Contract):
    assertion_id: Identifier
    revision_id: Identifier
    parent_revision_id: Identifier | None = None
    creator_id: Identifier
    created_at: AwareDatetime
    origin: Literal["manual", "extracted", "imported"]
    original_wording: Text
    predicate: Identifier
    roles: tuple[Participant, ...] = Field(min_length=1)
    qualifiers: tuple[Qualifier, ...] = ()
    anchor_ids: tuple[Identifier, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def check_metadata(self) -> Self:
        unique(self.anchor_ids, "anchor reference")
        unique((q.dimension for q in self.qualifiers), "qualifier")
        if self.parent_revision_id == self.revision_id:
            raise ValueError("a revision cannot supersede itself")
        return self


class Finding(Revision):
    kind: Literal["finding"]
    outcome: Identifier
    direction: Literal["supports", "contradicts", "neutral", "mixed", "uncertain"]
    unit: Identifier


class Guidance(Revision):
    kind: Literal["recommendation", "restriction"]
    actor_role: Identifier
    modality: Literal["may", "should", "must"]
    polarity: Literal["positive", "negative"]
    guard: Guard
    exceptions: Guard
    choices: Choices | None = None
    # The predicate is the action. Issuer grade is independent of evidence certainty.
    grade: Text


class Step(Revision):
    kind: Literal["step"]
    applies_to: Binding | None = None


class Rule(Revision):
    kind: Literal["rule", "criterion"]
    guard: Guard
    ordered_steps: tuple[Identifier, ...] = ()


class Definition(Revision):
    kind: Literal["definition"]
    meaning: Text


class Threshold(Contract):
    operator: Literal["lt", "le", "eq", "ge", "gt"]
    value: Number
    unit: Identifier


class Instrument(Revision):
    kind: Literal["instrument", "score"]
    version: Text
    inputs: tuple[Identifier, ...] = Field(min_length=1)
    thresholds: tuple[Threshold, ...]
    missing_input_handling: Text
    interpretation_limits: Text
    source_permissions: Text


Assertion = Annotated[
    Finding | Guidance | Step | Rule | Definition | Instrument, Field(discriminator="kind")
]


class Draft(Contract):
    """One selected revision per assertion. Historical predecessors live outside this set."""

    project_id: Identifier
    snapshot_id: Identifier
    domain_id: Identifier
    domain_version: Text
    documents: tuple[Document, ...] = Field(min_length=1)
    anchors: tuple[Anchor, ...] = Field(min_length=1)
    assertions: tuple[Assertion, ...] = Field(min_length=1)


class Hold(Contract):
    reason: Literal[
        "missing_kind",
        "unsupported_kind",
        "unresolved_dimension",
        "unverified_unit",
        "missing_separate_evidence",
        "unverified_exclusivity",
    ]
    field: Text
