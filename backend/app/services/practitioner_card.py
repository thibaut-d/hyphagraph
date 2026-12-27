"""Editorial history for one cleared selection. Callers authorize and lock the review."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research_graph import EditorialDecision, PractitionerDraft
from app.schemas.research_review import (
    CardCommand,
    CardRevision,
    CardStage,
    DecideCard,
    EditorialRecord,
    SaveCard,
    SubmitCard,
)
from app.services.research_graph import utc
from app.utils.errors import AppException, ErrorCode


def _visible(actor: UUID):
    return or_(PractitionerDraft.author_id == actor, PractitionerDraft.submitted_at.is_not(None))


def _stage(submitted: datetime | None, action: str | None) -> CardStage:
    if action == "approve":
        return "approve"
    if action == "revise":
        return "revise"
    return "submitted" if submitted else "private"


async def stages(db: AsyncSession, actor: UUID, clearances: list[UUID]) -> dict[UUID, CardStage]:
    """Inbox metadata excludes the text and all unshared revisions of another author."""
    if not clearances:
        return {}
    rows = await db.execute(
        select(
            PractitionerDraft.clearance_id, PractitionerDraft.submitted_at, EditorialDecision.action
        )
        .outerjoin(EditorialDecision, EditorialDecision.draft_id == PractitionerDraft.id)
        .where(PractitionerDraft.clearance_id.in_(clearances), _visible(actor))
        .order_by(PractitionerDraft.number.desc())
    )
    result: dict[UUID, CardStage] = {}
    for key, submitted, action in rows:
        result.setdefault(key, _stage(submitted, action))
    return result


async def history(db: AsyncSession, actor: UUID, clearance: UUID) -> list[CardRevision]:
    rows = await db.execute(
        select(PractitionerDraft, EditorialDecision)
        .outerjoin(EditorialDecision, EditorialDecision.draft_id == PractitionerDraft.id)
        .where(PractitionerDraft.clearance_id == clearance, _visible(actor))
        .order_by(PractitionerDraft.number.desc())
    )
    return [
        CardRevision(
            id=draft.id,
            number=draft.number,
            clearance_id=clearance,
            author_id=draft.author_id,
            question=draft.question,
            scope=draft.scope,
            wording=draft.wording,
            limits=draft.limits,
            citations=draft.citations or [],
            created_at=utc(draft.created_at),
            submitted_at=utc(draft.submitted_at) if draft.submitted_at else None,
            decision=EditorialRecord(
                draft_id=draft.id,
                action=decision.action,
                reason=decision.reason,
                actor_id=decision.actor_id,
                created_at=utc(decision.created_at),
            )
            if decision
            else None,
        )
        for draft, decision in rows
    ]


def current_stage(cards: list[CardRevision]) -> CardStage | None:
    if not cards:
        return None
    latest = cards[0]
    return _stage(latest.submitted_at, latest.decision.action if latest.decision else None)


async def apply(db: AsyncSession, actor: UUID, clearance: UUID, command: CardCommand) -> None:
    # Serialize through the parent review. Text is append-only. A pending submission
    # must receive a decision before it can have a successor.
    result = await db.execute(
        select(PractitionerDraft, EditorialDecision)
        .outerjoin(EditorialDecision, EditorialDecision.draft_id == PractitionerDraft.id)
        .where(PractitionerDraft.clearance_id == clearance)
        .order_by(PractitionerDraft.number.desc())
        .limit(1)
    )
    draft, decision = result.one_or_none() or (None, None)
    conflict = AppException(409, ErrorCode.DATABASE_CONSTRAINT_VIOLATION, "Reload the card")
    if isinstance(command, SaveCard):
        if command.previous != (draft.id if draft else None):
            raise conflict
        if draft and draft.submitted_at and not decision:
            raise conflict
        db.add(
            PractitionerDraft(
                clearance_id=clearance,
                author_id=actor,
                number=draft.number + 1 if draft else 1,
                citations=[c.model_dump(mode="json") for c in command.citations],
                **command.model_dump(exclude={"previous", "action", "citations"}),
            )
        )
    elif isinstance(command, SubmitCard):
        if (
            not draft
            or draft.id != command.draft_id
            or draft.submitted_at
            or draft.author_id != actor
        ):
            raise conflict
        draft.submitted_at = datetime.now(timezone.utc)
    elif isinstance(command, DecideCard):
        if not draft or draft.id != command.draft_id or not draft.submitted_at or decision:
            raise conflict
        db.add(EditorialDecision(actor_id=actor, **command.model_dump()))
    await db.flush()
