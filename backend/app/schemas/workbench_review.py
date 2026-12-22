"""Append-only H1 decisions and a lossless, access-controlled review archive."""

from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime

from app.schemas.workbench import Assertion, Digest, Index, Positive
from app.schemas.workbench_comparison import Comparison
from app.schemas.workbench_domain import Contract, Identifier, Text
from app.schemas.workbench_project import FrozenDraft, Manifest

Action = Literal["keep", "accept", "reject", "correct", "add", "defer", "undo"]


class Command(Contract):
    comparison: Digest
    operation_id: UUID
    expected: Index
    target: Text
    action: Action
    reason: Text
    anchors: tuple[Identifier, ...] = ()
    correction: Assertion | None = None
    reverses: Positive | None = None


class Unit(Contract):
    target: Text
    assertions: tuple[Assertion, ...]
    resolved: bool = False


class Change(Contract):
    command: Command
    number: Positive
    predecessor: Digest
    before: Unit
    after: Unit


class Event(Contract):
    change: Change
    digest: Digest
    actor: UUID | None
    at: AwareDatetime


class Journal(Contract):
    comparison: Comparison
    events: tuple[Event, ...]
    working: tuple[Unit, ...]
    pending: tuple[Text, ...]


class ReviewArchive(Contract):
    format: Literal["review.1"] = "review.1"
    manifest: Manifest
    project_id: UUID
    manual: FrozenDraft | None
    machine: FrozenDraft
    journal: Journal
    charges: tuple[tuple[UUID, Index, Index | None], ...]
