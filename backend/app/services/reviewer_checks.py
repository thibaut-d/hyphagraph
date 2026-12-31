"""One documented verification per submitted text. No account-wide approval rights."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research_graph import (
    EditorialDecision,
    PractitionerDraft,
    ResearchDecision,
    ResearchGraph,
    ResearchGraphRevision,
    ResearchReview,
    ReviewerCheck,
)
from app.models.user import User
from app.schemas.reviewer_check import CheckRecord, RevokeCheck, VerifyReviewer
from app.services.research_graph import utc
from app.utils.errors import AppException, ErrorCode
from app.utils.permissions import require_permission


def _submissions():
    """Follow the actual clearance. No caller-supplied subject or identity is authoritative."""
    return (
        select(PractitionerDraft)
        .select_from(PractitionerDraft)
        .join(ResearchDecision, ResearchDecision.id == PractitionerDraft.clearance_id)
        .join(ResearchReview, ResearchReview.id == ResearchDecision.review_id)
        .join(ResearchGraphRevision, ResearchGraphRevision.id == ResearchReview.revision_id)
        .join(ResearchGraph, ResearchGraph.id == ResearchGraphRevision.graph_id)
        .join(User, User.id == ResearchReview.reviewer_id)
        .outerjoin(EditorialDecision, EditorialDecision.draft_id == PractitionerDraft.id)
        .where(
            PractitionerDraft.submitted_at.is_not(None),
            PractitionerDraft.author_id == ResearchGraph.owner_id,
            ResearchDecision.action == "ready",
            ResearchDecision.actor_id == User.id,
            ResearchGraph.owner_id != User.id,
            User.is_active.is_(True),
            User.is_verified.is_(True),
        )
    )


def current_checks():
    """The same predicate gates approval, private history and anonymous reading."""
    return (
        _submissions()
        .join(ReviewerCheck, ReviewerCheck.draft_id == PractitionerDraft.id)
        .with_only_columns(ReviewerCheck)
        .where(
            ReviewerCheck.topic_id == ResearchGraph.entity_id,
            ReviewerCheck.reviewer_id == User.id,
            ReviewerCheck.verified_by != User.id,
            ReviewerCheck.verified_by != ResearchGraph.owner_id,
            ReviewerCheck.revoked_at.is_(None),
            ReviewerCheck.expires_at > datetime.now(timezone.utc),
            or_(
                and_(EditorialDecision.id.is_(None), ReviewerCheck.decision_id.is_(None)),
                and_(
                    EditorialDecision.id == ReviewerCheck.decision_id,
                    EditorialDecision.action == "approve",
                    EditorialDecision.actor_id == User.id,
                ),
            ),
        )
    )


async def require_check(db: AsyncSession, draft: UUID, actor: UUID) -> ReviewerCheck:
    check = await db.scalar(
        current_checks()
        .where(
            ReviewerCheck.draft_id == draft,
            ReviewerCheck.reviewer_id == actor,
            ReviewerCheck.decision_id.is_(None),
        )
        .with_for_update(of=(ReviewerCheck, User))
        .execution_options(populate_existing=True)
    )
    require_permission(
        check is not None and utc(check.expires_at) > datetime.now(timezone.utc),
        "Current verification required for this reviewer, subject and submitted version",
    )
    assert check is not None
    return check


def _record(check: ReviewerCheck) -> CheckRecord:
    return CheckRecord(
        id=check.id,
        draft_id=check.draft_id,
        topic_id=check.topic_id,
        reference=check.reference,
        reviewer_id=check.reviewer_id,
        verified_by=check.verified_by,
        decision_id=check.decision_id,
        created_at=utc(check.created_at),
        expires_at=utc(check.expires_at),
        revoked_at=utc(check.revoked_at) if check.revoked_at else None,
        revoked_by=check.revoked_by,
        revocation_reason=check.revocation_reason,
    )


def _conflict():
    return AppException(
        409,
        ErrorCode.DATABASE_CONSTRAINT_VIOLATION,
        "Check the submitted version or reload verification history",
    )


class ReviewerChecks:
    def __init__(self, db: AsyncSession, admin: User):
        require_permission(admin.is_superuser and admin.is_active and admin.is_verified)
        self.db = db
        self.admin = admin.id

    async def history(self, reviewer: UUID) -> list[CheckRecord]:
        rows = await self.db.scalars(
            select(ReviewerCheck)
            .where(ReviewerCheck.reviewer_id == reviewer)
            .order_by(ReviewerCheck.created_at.desc(), ReviewerCheck.id)
        )
        return [_record(row) for row in rows]

    async def verify(self, reviewer: UUID, data: VerifyReviewer) -> CheckRecord:
        require_permission(self.admin != reviewer, "Independent verification required")
        # Serialize with submit, approve and request-changes on the same review.
        draft = await self.db.scalar(
            _submissions()
            .where(
                PractitionerDraft.id == data.draft_id,
                User.id == reviewer,
                ResearchGraph.entity_id == data.topic_id,
                EditorialDecision.id.is_(None),
            )
            .with_for_update(of=ResearchReview)
        )
        if not draft:
            raise _conflict()
        require_permission(self.admin != draft.author_id, "Independent verification required")
        # Re-read after the lock. A concurrent decision can predate our acquisition.
        existing = await self.db.scalar(
            select(ReviewerCheck.id).where(
                ReviewerCheck.draft_id == draft.id, ReviewerCheck.revoked_at.is_(None)
            )
        )
        if existing or await self.db.scalar(
            select(EditorialDecision.id).where(EditorialDecision.draft_id == draft.id)
        ):
            raise _conflict()
        expiry = data.expires_at.astimezone(timezone.utc)
        if expiry <= datetime.now(timezone.utc):
            raise AppException(422, ErrorCode.VALIDATION_ERROR, "Verification already expired")
        check = ReviewerCheck(
            draft_id=draft.id,
            topic_id=data.topic_id,
            reviewer_id=reviewer,
            verified_by=self.admin,
            reference=data.reference,
            expires_at=expiry,
        )
        self.db.add(check)
        await self.db.flush()
        result = _record(check)
        await self.db.commit()
        return result

    async def revoke(self, reviewer: UUID, check_id: UUID, data: RevokeCheck) -> CheckRecord:
        check = await self.db.scalar(
            select(ReviewerCheck)
            .where(
                ReviewerCheck.id == check_id,
                ReviewerCheck.reviewer_id == reviewer,
                ReviewerCheck.revoked_at.is_(None),
            )
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if not check:
            raise _conflict()
        check.revoked_at = datetime.now(timezone.utc)
        check.revoked_by = self.admin
        check.revocation_reason = data.reason
        result = _record(check)
        await self.db.commit()
        return result
