"""Inputs and immutable results for one independent comparison run."""

from typing import Literal, Self
from uuid import UUID

from pydantic import AwareDatetime, Field, model_validator

from app.schemas.workbench import Anchor, Digest, Document, Draft, Positive
from app.schemas.workbench_domain import Contract, Domain, Identifier, Text, unique

Arm = Literal["H0", "A0", "R"]
Role = Literal["author", "worker", "reviewer", "reference"]


class Assignment(Contract):
    user_id: UUID
    role: Role


class SelectedPage(Contract):
    document_revision_id: Identifier
    page: Positive
    visual_ids: tuple[Identifier, ...] = ()


class Manifest(Contract):
    question: Text
    cutoff: AwareDatetime
    domain: Domain
    dictionary_version: Text
    instructions_version: Text
    schema_version: Text
    comparison_version: Text
    policy_version: Text
    evidence_scope: Identifier
    scoring_unit: Text
    spending_limit_cents: int = Field(strict=True, ge=0)
    documents: tuple[Document, ...] = Field(min_length=1)
    pages: tuple[SelectedPage, ...] = Field(min_length=1)
    anchors: tuple[Anchor, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def check_selection(self) -> Self:
        pages = {(p.document_revision_id, p.page) for p in self.pages}
        if len(pages) != len(self.pages):
            raise ValueError("duplicate selected page")
        if {d.revision_id for d in self.documents} != {doc for doc, _ in pages}:
            raise ValueError("missing or unselected document")
        unique((v for p in self.pages for v in p.visual_ids), "visual")
        for a in self.anchors:
            if (a.document_revision_id, a.page) not in pages:
                raise ValueError(f"unselected page for {a.id}")
        return self


class PageResult(Contract):
    document_revision_id: Identifier
    page: Positive
    status: Literal["processed", "missing", "unreadable", "truncated", "awaiting_visual_check"]
    inspected_visual_ids: tuple[Identifier, ...] = ()


class Submission(Contract):
    draft: Draft
    pages: tuple[PageResult, ...]
    resolved_anchor_ids: tuple[Identifier, ...]


class Edition(Contract):
    number: Positive
    digest: Digest
    actor_id: UUID | None
    created_at: AwareDatetime
    submission: Submission
    gaps: tuple[str, ...]


class Freeze(Contract):
    snapshot_id: UUID
    number: Positive
    digest: Digest
    actor_id: UUID | None
    created_at: AwareDatetime


class FrozenDraft(Contract):
    freeze: Freeze
    edition: Edition


class Pair(Contract):
    manual: FrozenDraft
    machine: FrozenDraft
