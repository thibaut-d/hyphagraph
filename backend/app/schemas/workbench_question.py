"""Bounded documentary choice projection. Original language and UI locale are independent."""

from typing import Literal
from uuid import UUID

from app.schemas.workbench import Anchor, Digest, Positive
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


class PassageView(Contract):
    revision: Identifier
    issuer: Text
    jurisdiction: Text
    language: Text
    anchor: Anchor
    verified: bool
    approval: bool
