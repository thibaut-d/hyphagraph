"""An explicit public reference to a private, source-bound HAS generation."""

from datetime import timezone
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.has_publication import HasPublication as Pub
from app.models.long_running_job import LongRunningJob as Job
from app.models.long_running_job import LongRunningJobKind, LongRunningJobStatus
from app.models.user import User
from app.schemas.has_publication import (
    GuidanceCommand,
    GuidanceTask,
    PublishedGuidance,
    PublishGuidance,
)
from app.schemas.physician_preparation import GuidanceQuestion, Proposal, PublicationPlan
from app.schemas.research_review import Entry, PublicationRef
from app.services.has_preparation import has_plan
from app.services.long_running_job_service import utcnow
from app.services.physician_preparation import Anchor, _checked
from app.services.publication_history import with_publication_history
from app.services.publication_passages import digest
from app.services.research_graph import ChangedEvidence, ResearchGraphService, utc
from app.services.research_review import ResearchReviewService
from app.utils.errors import AppException, ErrorCode
from app.utils.permissions import require_permission

Plans = dict[UUID, tuple[PublicationPlan, list[Anchor]]]


def _conflict():
    return AppException(409, ErrorCode.DATABASE_CONSTRAINT_VIOLATION, "Reload the HAS publication")


def _digest(job: Job) -> str:
    return digest([str(job.user_id), str(job.source_id), job.request_payload, job.result_payload])


async def _proposal(db: AsyncSession, job: Job, plans: Plans, pub: Pub | None = None) -> Proposal:
    """Rebind the original response to current indexed passages, never client text."""
    if (
        job.kind != LongRunningJobKind.HAS_PREPARATION
        or job.status != LongRunningJobStatus.SUCCEEDED
        or not job.source_id
        or not job.result_payload
        or not job.result_payload.get("proposal")
        or (pub and (pub.publisher_id != job.user_id or pub.content_sha256 != _digest(job)))
    ):
        raise ChangedEvidence()
    if job.source_id not in plans:
        journal = ResearchReviewService(ResearchGraphService(db, job.user_id))
        plans[job.source_id] = await has_plan(journal, job.source_id, restore=False)
    plan, rows = plans[job.source_id]
    anchors = {a.row.id: a for a in rows}
    try:
        data = GuidanceQuestion.model_validate(
            {k: job.request_payload[k] for k in GuidanceQuestion.model_fields}
        )
        if plan.fingerprint != data.fingerprint or len(set(data.relations)) != len(data.relations):
            raise ChangedEvidence()
        selection = [anchors[r] for r in data.relations]
        proposal = _checked(job.result_payload["original"], data, selection)
        if (
            proposal.model_dump(mode="json") != job.result_payload["proposal"]
            or job.request_payload["revisions"] != [str(a.revision) for a in selection]
            or job.request_payload["source_revision"] != str(selection[0].source_revision)
        ):
            raise ChangedEvidence()
        return proposal
    except (ValueError, KeyError) as exc:
        raise ChangedEvidence() from exc


async def publish(db: AsyncSession, actor: User, data: PublishGuidance) -> PublicationRef:
    require_permission(actor.is_verified and actor.is_active)
    job = await db.scalar(
        select(Job)
        .where(
            Job.id == data.run_id,
            Job.user_id == actor.id,
            Job.kind == LongRunningJobKind.HAS_PREPARATION,
        )
        .with_for_update()
    )
    if not job:
        raise AppException(404, ErrorCode.NOT_FOUND, "Draft unavailable")
    await _proposal(db, job, {})
    previous = await db.scalar(
        select(Pub).where(Pub.run_id == job.id).order_by(Pub.number.desc()).limit(1)
    )
    if previous and (not previous.withdrawn_at or previous.correction):
        raise _conflict()
    publication = Pub(
        run_id=job.id,
        publisher_id=actor.id,
        entry=data.entry,
        number=previous.number + 1 if previous else 1,
        content_sha256=_digest(job),
    )
    db.add(publication)
    try:
        await db.flush()
        ref = PublicationRef.model_validate(publication)
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise _conflict() from exc
    return ref


def _status(pub: Pub, reviewer: User | None) -> str:
    if pub.correction:
        return "revise"
    if not pub.reviewer_id:
        return "published"
    if pub.revoked_at:
        return "revoked"
    if (
        not pub.verified_by
        or not pub.submitted_at
        or not pub.verified_at
        or not pub.reference
        or not pub.expires_at
        or not reviewer
        or not reviewer.is_active
        or not reviewer.is_verified
        or reviewer.id != pub.reviewer_id
        or len({pub.publisher_id, pub.reviewer_id, pub.verified_by}) != 3
    ):
        return "pending"
    if utc(pub.expires_at) <= utcnow():
        return "expired"
    return "validated" if pub.validated_at else "ready"


def _rows():
    return (
        select(Pub, Job, User)
        .join(Job, Job.id == Pub.run_id)
        .outerjoin(User, User.id == Pub.reviewer_id)
        .where(Job.kind == LongRunningJobKind.HAS_PREPARATION, Job.user_id == Pub.publisher_id)
        .order_by(Pub.created_at.desc(), Pub.id)
    )


async def public_guidance(db: AsyncSession, entry: Entry) -> list[PublishedGuidance]:
    plans: Plans = {}
    cards = []
    for pub, job, reviewer in await db.execute(
        _rows().where(Pub.entry == entry, Pub.withdrawn_at.is_(None))
    ):
        try:
            proposal = await _proposal(db, job, plans, pub)
        except ChangedEvidence:
            continue
        cards.append(
            PublishedGuidance(
                **PublicationRef.model_validate(pub).model_dump(),
                **proposal.card.model_dump(),
                published_at=utc(pub.created_at),
                topic=None,
                origin="ai",
                model=job.result_payload["model"],
                validated_at=utc(pub.validated_at)
                if _status(pub, reviewer) == "validated"
                else None,
                citations=proposal.citations,
                evidence=[],
                omitted=0,
                omitted_directions=[],
            )
        )
    return await with_publication_history(db, cards, verified_study_decisions=None)


async def tasks(db: AsyncSession, actor: User, preparing: bool) -> list[GuidanceTask]:
    if preparing:
        predicate = (Pub.publisher_id == actor.id) & or_(
            Pub.withdrawn_at.is_(None), Pub.correction.is_not(None)
        )
    else:
        access = Pub.reviewer_id == actor.id
        if actor.is_superuser and actor.is_verified:
            access = or_(access, Pub.reviewer_id.is_not(None))
        predicate = access & (Pub.publisher_id != actor.id) & Pub.withdrawn_at.is_(None)
    result = []
    plans: Plans = {}
    for pub, job, reviewer in await db.execute(_rows().where(predicate)):
        role = "author" if preparing else "reviewer" if pub.reviewer_id == actor.id else "admin"
        status = _status(pub, reviewer)
        try:
            proposal = await _proposal(db, job, plans, pub)
        except ChangedEvidence:
            if not preparing:
                continue
            status = "stale" if not pub.withdrawn_at else "revise"
            question = job.request_payload["question"]
        else:
            question = proposal.card.question
        result.append(
            GuidanceTask(
                **PublicationRef.model_validate(pub).model_dump(),
                question=question,
                role=role,
                reviewer_id=pub.reviewer_id,
                status=status,
                expires_at=utc(pub.expires_at) if pub.expires_at else None,
                correction=pub.correction,
                reference=pub.reference if role == "admin" else None,
            )
        )
    return result


async def update(
    db: AsyncSession, actor: User, publication_id: UUID, data: GuidanceCommand
) -> PublicationRef:
    row = (
        await db.execute(
            _rows()
            .where(Pub.id == publication_id, Pub.withdrawn_at.is_(None))
            .with_for_update(of=Pub)
            .execution_options(populate_existing=True)
        )
    ).one_or_none()
    if not row:
        raise _conflict()
    pub, job, reviewer = row
    if data.action in ("withdraw", "submit"):
        require_permission(pub.publisher_id == actor.id)
    elif data.action in ("verify", "revoke"):
        require_permission(
            actor.is_superuser
            and actor.is_verified
            and actor.id not in (pub.publisher_id, pub.reviewer_id)
        )
    else:
        require_permission(
            actor.is_verified and pub.reviewer_id == actor.id and pub.publisher_id != actor.id
        )
    if data.action not in ("withdraw", "revoke"):
        await _proposal(db, job, {}, pub)
    now = utcnow()
    if data.action == "submit":
        if pub.reviewer_id:
            raise _conflict()
        peer = await db.get(User, data.reviewer_id)
        if not peer or not peer.is_active or not peer.is_verified or peer.id == actor.id:
            raise AppException(422, ErrorCode.VALIDATION_ERROR, "Choose another verified reviewer")
        pub.reviewer_id, pub.submitted_at = peer.id, now
    elif data.action == "verify":
        if (
            pub.verified_by
            or not reviewer
            or reviewer.id != data.reviewer_id
            or not reviewer.is_active
            or not reviewer.is_verified
            or data.expires_at <= now
        ):
            raise _conflict()
        pub.verified_by, pub.verified_at = actor.id, now
        pub.reference, pub.expires_at = data.reference, data.expires_at.astimezone(timezone.utc)
    elif data.action == "revoke":
        if not pub.verified_by or pub.revoked_at:
            raise _conflict()
        pub.revoked_by, pub.revoked_at, pub.revocation_reason = actor.id, now, data.reason
    elif data.action == "approve":
        if not data.human_confirmed or _status(pub, reviewer) != "ready":
            raise _conflict()
        pub.validated_at = now
    elif data.action in ("revise", "withdraw"):
        if data.action == "revise":
            pub.correction = data.reason
        pub.withdrawn_by, pub.withdrawn_at = actor.id, now
    ref = PublicationRef.model_validate(pub)
    await db.commit()
    return ref
