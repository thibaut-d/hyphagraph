"""Editorial history for one cleared selection. Callers authorize and lock the review."""

from datetime import datetime, timezone
from typing import get_args
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research_graph import (
    EditorialDecision,
    PhysicianPublication,
    PhysicianRun,
    PractitionerDraft,
    ReviewerCheck,
)
from app.models.source_revision import SourceRevision
from app.schemas.relation import RelationRead
from app.schemas.research_review import (
    CardCommand,
    CardRevision,
    CardStage,
    CardTextField,
    DecideCard,
    EditorialRecord,
    PublicationRef,
    PublishCard,
    SaveCard,
    SubmitCard,
    WithdrawCard,
)
from app.services.research_graph import utc
from app.services.reviewer_checks import current_checks, require_check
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
    checked = (
        current_checks()
        .with_only_columns(ReviewerCheck.draft_id)
        .where(PractitionerDraft.clearance_id == clearance)
    )
    rows = await db.execute(
        select(
            PractitionerDraft,
            EditorialDecision,
            PhysicianRun.proposal["entry"].as_string(),
            PhysicianRun.model,
            PhysicianRun.proposal["card"],
            PractitionerDraft.id.in_(checked),
        )
        .outerjoin(PhysicianRun, PhysicianRun.id == PractitionerDraft.ai_run_id)
        .outerjoin(EditorialDecision, EditorialDecision.draft_id == PractitionerDraft.id)
        .where(PractitionerDraft.clearance_id == clearance, _visible(actor))
        .order_by(PractitionerDraft.number.desc())
    )
    return [
        CardRevision(
            id=draft.id,
            qualification_current=qualified,
            number=draft.number,
            clearance_id=clearance,
            ai_run_id=draft.ai_run_id,
            ai_model=model,
            ai_changed_fields=[
                field
                for field in get_args(CardTextField)
                if getattr(draft, field) != original[field]
            ]
            if original is not None
            else None,
            suggested_entry=entry,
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
                human_confirmed=decision.human_confirmed,
                reason=decision.reason,
                actor_id=decision.actor_id,
                created_at=utc(decision.created_at),
            )
            if decision
            else None,
        )
        for draft, decision, entry, model, original, qualified in rows
    ]


def current_stage(cards: list[CardRevision]) -> CardStage | None:
    if not cards:
        return None
    latest = cards[0]
    return _stage(latest.submitted_at, latest.decision.action if latest.decision else None)


async def publishable(db: AsyncSession, selected: dict[UUID, RelationRead]) -> bool:
    if not selected or any(
        row.status != "confirmed"
        or (row.abstract_match and not row.passage)
        or (row.passage and row.passage.assessment == "conflict")
        for row in selected.values()
    ):
        return False
    sources = {row.source_id for row in selected.values()}
    confirmed = await db.scalars(
        select(SourceRevision.source_id).where(
            SourceRevision.source_id.in_(sources),
            SourceRevision.is_current.is_(True),
            SourceRevision.status == "confirmed",
        )
    )
    return set(confirmed) == sources


async def publication(db: AsyncSession, clearance: UUID) -> PublicationRef | None:
    row = (
        await db.execute(
            select(PhysicianPublication.id, PhysicianPublication.entry, PractitionerDraft.number)
            .join(PractitionerDraft, PractitionerDraft.id == PhysicianPublication.draft_id)
            .where(
                PhysicianPublication.clearance_id == clearance,
                PhysicianPublication.withdrawn_at.is_(None),
            )
        )
    ).one_or_none()
    return PublicationRef.model_validate(row) if row else None


async def _withdraw(db: AsyncSession, active: PhysicianPublication, actor: UUID) -> None:
    active.withdrawn_at = datetime.now(timezone.utc)
    active.withdrawn_by = actor
    await db.flush()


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
    active = await db.scalar(
        select(PhysicianPublication).where(
            PhysicianPublication.clearance_id == clearance,
            PhysicianPublication.withdrawn_at.is_(None),
        )
    )
    if isinstance(command, WithdrawCard):
        if not active or active.id != command.publication_id or active.publisher_id != actor:
            raise conflict
        await _withdraw(db, active, actor)
    elif isinstance(command, PublishCard):
        if (
            not draft
            or draft.id != command.draft_id
            or draft.author_id != actor
            or (decision and decision.action == "revise")
            or command.replaces != (active.id if active else None)
            or (active and active.draft_id == draft.id and active.entry == command.entry)
        ):
            raise conflict
        if active:
            await _withdraw(db, active, actor)
        db.add(
            PhysicianPublication(
                clearance_id=clearance, draft_id=draft.id, entry=command.entry, publisher_id=actor
            )
        )
    elif isinstance(command, SaveCard):
        if command.previous != (draft.id if draft else None):
            raise conflict
        if draft and draft.submitted_at and not decision:
            raise conflict
        db.add(
            PractitionerDraft(
                clearance_id=clearance,
                author_id=actor,
                number=draft.number + 1 if draft else 1,
                ai_run_id=command.ai_run_id or (draft.ai_run_id if draft else None),
                citations=[c.model_dump(mode="json") for c in command.citations],
                **command.model_dump(exclude={"previous", "action", "ai_run_id", "citations"}),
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
        if command.action == "revise":
            if command.human_confirmed:
                raise conflict
            if active and active.draft_id == draft.id:
                await _withdraw(db, active, actor)
        check = await require_check(db, draft.id, actor) if command.action == "approve" else None
        opinion = EditorialDecision(actor_id=actor, **command.model_dump())
        db.add(opinion)
        if check:
            await db.flush()
            check.decision_id = opinion.id
    await db.flush()
