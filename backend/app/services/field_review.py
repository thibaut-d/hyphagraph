"""Resolve an exact, previously shared card without granting access to the owner's drafts."""

import json
from functools import lru_cache
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research_graph import (
    EvidenceOpinion,
    PractitionerDraft,
    ResearchDecision,
    ResearchGraphRevision,
    ResearchReview,
)
from app.schemas.evidence_comparison import Boundary
from app.schemas.research_graph import GraphFieldEdit, GraphSnapshot
from app.schemas.research_review import FieldCheck, FieldReview, PriorCard, SourceFragment
from app.services.publication_passages import ARTICLES, digest
from app.services.research_graph import ChangedEvidence
from app.utils.errors import AppException, ErrorCode


@lru_cache(maxsize=1)
def _locations() -> list[dict]:
    return json.loads(ARTICLES.with_name("field_review_fragments.json").read_text(encoding="utf-8"))


def fragments_for(edit: GraphFieldEdit) -> list[SourceFragment]:
    ref = edit.evidence.transcription_ref
    if not ref or not ref.article or ref.ambiguous:
        return []
    for location in _locations():
        if (
            location["pmid"] == ref.pmid
            and location["pmcid"] == ref.pmcid
            and location["indexed_sha256"] == ref.article.document_sha256
            and location["field"] == edit.field
            and location["block"] == edit.support.block
        ):
            return [SourceFragment.model_validate(row) for row in location["fragments"]]
    return []


async def _prior_card(db: AsyncSession, graph_id: UUID, edit: GraphFieldEdit) -> PriorCard | None:
    boundary = await db.scalar(
        select(EvidenceOpinion.boundary).where(
            EvidenceOpinion.review_id == edit.review_id,
            EvidenceOpinion.actor_id == edit.reviewer_id,
            EvidenceOpinion.token == edit.opinion_token,
        )
    )
    if not boundary:
        raise ChangedEvidence()
    draft_id = Boundary.model_validate(boundary).draft
    if not draft_id:
        return None
    draft = await db.scalar(
        select(PractitionerDraft)
        .join(ResearchDecision, ResearchDecision.id == PractitionerDraft.clearance_id)
        .join(ResearchReview, ResearchReview.id == ResearchDecision.review_id)
        .join(ResearchGraphRevision, ResearchGraphRevision.id == ResearchReview.revision_id)
        .where(
            PractitionerDraft.id == draft_id,
            PractitionerDraft.submitted_at.is_not(None),
            ResearchDecision.action == "ready",
            ResearchReview.id == edit.review_id,
            ResearchReview.reviewer_id == edit.reviewer_id,
            ResearchGraphRevision.graph_id == graph_id,
            ResearchGraphRevision.number == edit.based_on,
        )
    )
    if not draft:
        raise ChangedEvidence()
    return PriorCard(
        id=draft.id,
        number=draft.number,
        review_id=edit.review_id,
        graph_version=edit.based_on,
        question=draft.question,
        scope=draft.scope,
        wording=draft.wording,
        limits=draft.limits,
        citations=draft.citations or [],
    )


async def prepare_check(
    db: AsyncSession, review: ResearchReview, snapshot: GraphSnapshot
) -> FieldReview:
    cards: dict[UUID, PriorCard] = {}
    fragments = {}
    for edit in snapshot.field_edits:
        if edit.reviewer_id != review.reviewer_id:
            raise ChangedEvidence()
        prior = await _prior_card(db, snapshot.graph_id, edit)
        if prior:
            cards[prior.id] = prior
        fragments[edit.evidence.pin.relation] = fragments_for(edit)
    token = digest(
        [
            str(review.id),
            [edit.model_dump(mode="json") for edit in snapshot.field_edits],
            [card.model_dump(mode="json") for card in cards.values()],
            {str(key): [row.model_dump() for row in rows] for key, rows in fragments.items()},
        ]
    )
    return FieldReview(token=token, prior_cards=list(cards.values()), fragments=fragments)


def verify_check(context: FieldReview | None, check: FieldCheck | None) -> None:
    if context and check and check.token != context.token:
        raise ChangedEvidence()
    if (
        not context
        or not check
        or (
            sorted(check.checked_relations) != sorted(context.fragments)
            or sorted(item.draft for item in check.assessments)
            != sorted(card.id for card in context.prior_cards)
        )
    ):
        raise AppException(422, ErrorCode.VALIDATION_ERROR, "Check each source and shared card")
    context.recorded = check
