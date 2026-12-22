"""The offline pilot never asserts actual human independence or clinical approval."""

from typing import Literal
from uuid import UUID

from app.schemas.workbench import Digest
from app.schemas.workbench_domain import Contract, Identifier, Text
from app.schemas.workbench_policy import Decision, Projection

Outcome = Literal["exact", "partial", "divergent", "manual_only", "machine_only", "indeterminate"]


class Alignment(Contract):
    id: Digest
    manual: tuple[Identifier, ...]
    machine: tuple[Identifier, ...]
    outcome: Outcome
    changes: tuple[Text, ...] = ()
    evidence_changes: tuple[Text, ...] = ()
    reason: Text


class Checklist(Contract):
    snapshot_id: UUID
    digest: Digest
    gaps: tuple[Identifier, ...]
    unresolved: tuple[Identifier, ...]


class Comparison(Contract):
    key: Digest
    simulated: Literal[True] = True
    mode: Literal["independent", "assisted"]
    comparison_version: Text
    manual: Projection | None
    machine: Projection
    manual_digest: Digest | None
    machine_digest: Digest
    manual_decisions: tuple[Decision, ...]
    machine_decisions: tuple[Decision, ...]
    alignments: tuple[Alignment, ...] | None
    checklist: Checklist | None
