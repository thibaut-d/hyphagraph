"""Apply one qualified amendment to a new private revision after review."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select

from app.models.research_graph import ResearchGraph, ResearchGraphRevision, ResearchReview
from app.schemas.finding_request import Target
from app.schemas.research_graph import FieldCorrection, GraphFieldEdit, GraphSnapshot
from app.services.evidence_comparison import compare
from app.services.finding_evidence import current_evidence
from app.services.research_graph import ChangedEvidence
from app.services.research_review import ResearchReviewService, _conflict, _missing
from app.utils.errors import AppException, ErrorCode


async def correct_field(
    journal: ResearchReviewService, review_id: UUID, data: FieldCorrection
) -> GraphSnapshot:
    # Serialize with opinion changes. Only the owner can derive a new version.
    row = (
        await journal.db.execute(
            select(ResearchReview, ResearchGraphRevision)
            .join(ResearchGraphRevision, ResearchGraphRevision.id == ResearchReview.revision_id)
            .join(ResearchGraph, ResearchGraph.id == ResearchGraphRevision.graph_id)
            .where(ResearchReview.id == review_id, ResearchGraph.owner_id == journal.actor)
            .with_for_update(of=ResearchReview)
        )
    ).one_or_none()
    if not row:
        raise _missing()
    review, revision = row
    if (
        not revision.is_current
        or revision.number != data.expected_version
        or not review.reviewer_id
    ):
        raise _conflict()
    await journal.check_reviewer(review.reviewer_id)
    snapshot = await journal.graphs.read(revision.graph_id, revision.number)
    pin = next((p for p in snapshot.pins if p.relation == data.relation), None)
    if not pin:
        raise _missing()
    comparison = await compare(journal, review_id, pin.source)
    opinion = comparison.opinion
    if (
        not opinion
        or opinion.token != data.opinion_token
        or opinion.graph != "revise"
        or opinion.actor_id != review.reviewer_id
        or not any(
            p.selected and p.relation == pin.relation and p.previous == p.current == pin.revision
            for p in comparison.boundary.findings
        )
    ):
        raise _conflict()
    reading = await journal.graphs.checked_reading(snapshot.entity_id, snapshot.pins)
    relation = next(
        r for group in reading.relations_by_kind.values() for r in group if r.id == pin.relation
    )
    evidence = await current_evidence(
        journal.db, Target(entity_id=snapshot.entity_id, pin=pin), relation
    )
    if evidence.source_revision != comparison.boundary.current:
        raise ChangedEvidence()
    original = getattr(evidence.context, data.field) if evidence.context else None
    if not original or original.strip() == data.value:
        raise AppException(422, ErrorCode.VALIDATION_ERROR, "Provide a changed qualifier")
    if data.support.block and not (evidence.transcription_ref and evidence.transcription_ref.pmcid):
        raise AppException(
            422, ErrorCode.VALIDATION_ERROR, "No identified article for this locator"
        )
    edit = GraphFieldEdit(
        evidence=evidence,
        original=original,
        field=data.field,
        value=data.value,
        reason=data.reason,
        support=data.support,
        review_id=review.id,
        opinion_token=opinion.token,
        reviewer_id=review.reviewer_id,
        author_id=journal.actor,
        based_on=revision.number,
        created_at=datetime.now(timezone.utc),
        previous_source=comparison.boundary.previous,
    )
    return await journal.graphs.reassess(snapshot.graph_id, data, edit)
