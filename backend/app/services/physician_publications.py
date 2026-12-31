"""Anonymous projection of intentionally published versions. No private review payloads."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research_graph import (
    EditorialDecision,
    PhysicianPublication,
    PhysicianRun,
    PractitionerDraft,
    ResearchDecision,
    ResearchGraph,
    ResearchGraphRevision,
    ResearchReview,
    ReviewerCheck,
)
from app.schemas.research_review import Entry, PublishedCard, PublishedEvidence
from app.services.practitioner_card import publishable
from app.services.publication_history import with_publication_history
from app.services.research_graph import ChangedEvidence, ResearchGraphService, utc
from app.services.research_review import ResearchReviewService
from app.services.reviewer_checks import current_checks


async def published_cards(
    db: AsyncSession, *, entry: Entry | None, topic: UUID | None
) -> list[PublishedCard]:
    pub, draft, graph, version = (
        PhysicianPublication,
        PractitionerDraft,
        ResearchGraph,
        ResearchGraphRevision,
    )
    verified = current_checks().with_only_columns(ReviewerCheck.decision_id)
    rows = await db.execute(
        select(
            pub,
            draft,
            ResearchReview,
            graph,
            version,
            EditorialDecision,
            PhysicianRun.model,
            EditorialDecision.id.in_(verified),
        )
        .select_from(pub)
        .join(draft, draft.id == pub.draft_id)
        .join(ResearchDecision, ResearchDecision.id == draft.clearance_id)
        .join(ResearchReview, ResearchReview.id == ResearchDecision.review_id)
        .join(version, version.id == ResearchReview.revision_id)
        .join(graph, graph.id == version.graph_id)
        .outerjoin(EditorialDecision, EditorialDecision.draft_id == draft.id)
        .outerjoin(PhysicianRun, PhysicianRun.id == draft.ai_run_id)
        .where(
            pub.entry == entry if topic is None else graph.entity_id == topic,
            pub.withdrawn_at.is_(None),
            pub.clearance_id == draft.clearance_id,
            pub.publisher_id == graph.owner_id,
            draft.author_id == graph.owner_id,
            graph.entity_id.is_not(None),
            ResearchDecision.action == "ready",
            ResearchDecision.actor_id == ResearchReview.reviewer_id,
            ResearchReview.reviewer_id != graph.owner_id,
        )
        .order_by(pub.created_at.desc(), pub.id)
    )
    cards = []
    for publication, text, review, owner_graph, revision, opinion, model, qualified in rows:
        if opinion and opinion.action != "approve":
            continue
        journal = ResearchReviewService(ResearchGraphService(db, owner_graph.owner_id))
        try:
            # Recheck the original evidence behind private readings without exposing them.
            snapshot = await journal.graphs.snapshot(owner_graph, revision)
            context, _, findings = await journal.evidence(snapshot, include_omitted=True)
        except ChangedEvidence:
            # A stale link must not show a different revision or outdated interpretation.
            continue
        selected = {pin.relation: findings[pin.relation] for pin in snapshot.pins}
        if context != review.context or not await publishable(db, selected):
            continue
        omitted = [row for rid, row in findings.items() if rid not in selected]
        directions = {
            "conflict" if row.passage and row.passage.assessment == "conflict" else row.direction
            for row in omitted
            if row.status == "confirmed"
        }
        versions = {row["relation"]: UUID(row["source_revision"]) for row in context}
        validated = (
            opinion
            and opinion.human_confirmed
            and qualified
            and text.submitted_at
            and opinion.actor_id == review.reviewer_id
        )
        cards.append(
            PublishedCard(
                id=publication.id,
                entry=publication.entry,
                number=text.number,
                topic=snapshot.entity_id,
                published_at=utc(publication.created_at),
                question=text.question,
                scope=text.scope,
                wording=text.wording,
                limits=text.limits,
                origin="ai" if text.ai_run_id else "author",
                model=model,
                validated_at=utc(opinion.created_at) if validated else None,
                omitted=len(omitted),
                omitted_directions=[
                    key
                    for key in ("contradicts", "neutral", "supports", "conflict")
                    if key in directions
                ],
                evidence=[
                    PublishedEvidence(
                        source=pin.source,
                        source_revision=versions[str(pin.relation)],
                        revision=pin.revision,
                        relation=pin.relation,
                        direction=selected[pin.relation].direction,
                        passage=selected[pin.relation].passage,
                    )
                    for pin in snapshot.pins
                ],
            )
        )
    return await with_publication_history(db, cards, verified_study_decisions=verified)
