"""Bounded documentary choice projection. Original language and UI locale are independent."""

from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.workbench import Anchor, Digest, Index, Positive
from app.schemas.workbench_domain import Contract, Identifier, Text
from app.schemas.workbench_policy import ReadingArm


class Selection(Contract):
    snapshot_id: UUID
    arm: ReadingArm
    evidence_scope: Identifier
    root: Identifier
    locale: Literal["en", "fr"]
    focus: Identifier | None = None
    expanded: tuple[Identifier, ...] = ()
    pinned: tuple[Identifier, ...] = ()


class Layout(Contract):
    view: Literal["path", "hyper", "consensus", "list"]
    zoom: float = Field(ge=0.7, le=2, allow_inf_nan=False)
    positions: dict[Identifier, tuple[int, int]] = Field(default_factory=dict, max_length=24)


class SavedQuestion(Contract):
    """Client-held selection, never an authorization or a cached answer."""

    version: Literal["view.1"]
    name: Text = Field(max_length=100)
    owner: UUID
    project: UUID
    selection: Selection
    key: Digest
    layout: Layout


class Vertex(Contract):
    id: Identifier
    concept: Identifier
    role: Literal["condition", "choice", "option", "attachment"]
    revision: Identifier


class Edge(Contract):
    id: Identifier
    start: Identifier
    end: Identifier
    predicate: Literal["requires", "option", "attachment"]
    revision: Identifier


class Group(Contract):
    assertion: Identifier
    revision: Identifier
    participants: tuple[Identifier, ...]
    anchors: tuple[Identifier, ...]
    documents: tuple[Identifier, ...]


class Topology(Contract):
    root: Identifier
    actor: Identifier
    modality: Literal["may", "should", "must"]
    polarity: Literal["positive", "negative"]
    guard: Literal["all_of", "any_of"]
    choice: Literal["all_of", "any_of"]
    context: Identifier
    exceptions: Text
    grade: Text
    nodes: tuple[Vertex, ...]
    links: tuple[Edge, ...]
    groups: tuple[Group, ...]


class Omission(Contract):
    revision: Identifier
    reason: Text
    # Keep ordinary omissions byte-compatible and link only direct blocked revisions.
    blocked_by: tuple[Identifier, ...] = Field(default=(), exclude_if=lambda value: not value)


class Answer(Contract):
    simulated: Literal[True] = True
    key: Digest | None
    selection: Selection
    policy_version: Text
    round: Positive
    question: Text
    focus: Identifier | None
    state: Literal["ready", "empty", "partial"]
    graph: Topology | None
    omitted: tuple[Omission, ...]


class WindowRequest(Contract):
    selection: Selection
    offset: Index = 0
    limit: int = Field(default=30, strict=True, ge=1, le=100)
    version: Digest | None = None


class Window(Contract):
    answer: Answer
    total_omitted: Index
    offset: Index
    next_offset: Index | None
    version: Digest


class Restored(Contract):
    answer: Answer
    layout: Layout


class Expansion(Contract):
    answer: Answer
    remaining: int
    refocus_required: bool


class PassageView(Contract):
    revision: Identifier
    issuer: Text
    jurisdiction: Text
    language: Text
    anchor: Anchor
    verified: bool
    approval: bool
