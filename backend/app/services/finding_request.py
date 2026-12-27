"""Private questions about one extracted statement. No graph or card writes."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError

from app.models.research_graph import FindingDraft, FindingRequest
from app.models.source_revision import SourceRevision
from app.schemas.finding_request import (
    Correction,
    DraftRead,
    DraftWrite,
    Evidence,
    Preview,
    RecordedContext,
    Reply,
    RequestRead,
    SendRequest,
    Target,
)
from app.services.publication_passages import digest
from app.services.research_graph import ChangedEvidence, utc
from app.services.research_review import ResearchReviewService
from app.utils.errors import AppException, ErrorCode


def _conflict() -> AppException:
    return AppException(409, ErrorCode.DATABASE_CONSTRAINT_VIOLATION, "Check existing requests")


def _text(value: object) -> str | None:
    return value if isinstance(value, str) and value.strip() else None


class FindingRequests:
    def __init__(self, journal: ResearchReviewService):
        self.journal = journal
        self.db = journal.db
        self.actor = journal.actor

    async def preview(self, target: Target) -> Preview:
        pin = target.pin
        reading = await self.journal.graphs.checked_reading(target.entity_id, [pin])
        row = next(
            r for group in reading.relations_by_kind.values() for r in group if r.id == pin.relation
        )
        source = await self.db.scalar(
            select(SourceRevision).where(
                SourceRevision.source_id == pin.source,
                SourceRevision.is_current.is_(True),
                SourceRevision.status == "confirmed",
            )
        )
        original = (row.evidence_context or {}).get("assertion_text")
        scope = row.scope or {}
        locations = [ref for ref in (row.passage, row.abstract_match, row.transcription_ref) if ref]
        if (
            not source
            or not isinstance(original, str)
            or not original.strip()
            or len(locations) > 1
            or any(
                ref.source_revision_id != source.id or ref.relation_revision_id != pin.revision
                for ref in locations
            )
        ):
            raise ChangedEvidence()
        evidence = Evidence(
            entity_id=target.entity_id,
            pin=pin,
            source_revision=source.id,
            title=source.title,
            original=original,
            passage=row.passage,
            abstract_match=row.abstract_match,
            transcription_ref=row.transcription_ref,
            context=RecordedContext(
                timeframe=_text(scope.get("timeframe")),
                comparator=_text(scope.get("comparator")),
                outcome_measure=_text(scope.get("outcome_measure")),
                statistical_support=_text((row.evidence_context or {}).get("statistical_support")),
            ),
        )
        return Preview(evidence=evidence, fingerprint=digest(evidence.model_dump(mode="json")))

    def _read(self, item: FindingRequest) -> RequestRead:
        return RequestRead(
            id=item.id,
            author_id=item.author_id,
            reviewer_id=item.reviewer_id,
            received=item.reviewer_id == self.actor,
            created_at=utc(item.created_at),
            reason=item.reason,
            proposal=item.proposal,
            evidence=item.evidence,
            response=item.response,
            answered_at=utc(item.answered_at) if item.answered_at else None,
        )

    async def inbox(self) -> list[RequestRead]:
        rows = await self.db.scalars(
            select(FindingRequest)
            .where(
                or_(
                    FindingRequest.author_id == self.actor, FindingRequest.reviewer_id == self.actor
                )
            )
            .order_by(FindingRequest.answered_at.is_not(None), FindingRequest.created_at.desc())
        )
        return [self._read(row) for row in rows]

    async def _verified(self, data: Correction) -> dict:
        preview = await self.preview(data)
        if preview.fingerprint != data.fingerprint:
            raise ChangedEvidence()
        # The author can choose a field, never supply the original value or source.
        if data.focus and not getattr(preview.evidence.context, data.focus, None):
            raise ChangedEvidence()
        return preview.evidence.model_copy(update={"focus": data.focus}).model_dump(mode="json")

    @staticmethod
    def _draft(row: FindingDraft) -> DraftRead:
        evidence = Evidence.model_validate(row.evidence)
        # Focus belongs to the author's wording, outside the source fingerprint.
        original = evidence.model_copy(update={"focus": None})
        return DraftRead(
            id=row.id,
            draft_id=row.draft_id,
            number=row.number,
            created_at=utc(row.created_at),
            reason=row.reason,
            proposal=row.proposal,
            evidence=evidence,
            fingerprint=digest(original.model_dump(mode="json")),
        )

    async def drafts(self, revision: UUID | None = None) -> list[DraftRead]:
        query = select(FindingDraft).where(
            FindingDraft.author_id == self.actor, FindingDraft.is_current.is_(True)
        )
        if revision is not None:
            query = query.where(FindingDraft.revision_id == revision)
        rows = await self.db.scalars(query.order_by(FindingDraft.created_at.desc()))
        return [self._draft(row) for row in rows]

    async def history(self, draft_id: UUID) -> list[DraftRead]:
        rows = await self.db.scalars(
            select(FindingDraft)
            .where(FindingDraft.author_id == self.actor, FindingDraft.draft_id == draft_id)
            .order_by(FindingDraft.number.desc())
        )
        return [self._draft(row) for row in rows]

    async def _owned(self, key: UUID) -> FindingDraft:
        row = await self.db.scalar(
            select(FindingDraft).where(FindingDraft.author_id == self.actor, FindingDraft.id == key)
        )
        if row is None:
            raise AppException(404, ErrorCode.NOT_FOUND, "Draft unavailable")
        if not row.is_current:
            raise _conflict()
        return row

    async def _finish(self, key: UUID, request_id: UUID | None = None) -> None:
        # Conditional update makes editing, archiving and sending mutually exclusive.
        closed = await self.db.scalar(
            update(FindingDraft)
            .where(
                FindingDraft.author_id == self.actor,
                FindingDraft.id == key,
                FindingDraft.is_current.is_(True),
            )
            .values(is_current=False, request_id=request_id)
            .returning(FindingDraft.id)
        )
        if closed is None:
            await self.db.rollback()
            raise _conflict()

    async def archive(self, key: UUID) -> None:
        await self._owned(key)
        await self._finish(key)
        await self.db.commit()

    async def save(self, data: DraftWrite) -> DraftRead:
        previous = await self._owned(data.previous_id) if data.previous_id else None
        if previous and self._draft(previous).fingerprint != data.fingerprint:
            raise ChangedEvidence()
        evidence = await self._verified(data)
        if previous:
            await self._finish(previous.id)
        row = FindingDraft(
            author_id=self.actor,
            draft_id=previous.draft_id if previous else uuid4(),
            number=previous.number + 1 if previous else 1,
            is_current=True,
            revision_id=data.pin.revision,
            reason=data.reason,
            proposal=data.proposal,
            evidence=evidence,
        )
        self.db.add(row)
        try:
            await self.db.flush()
        except IntegrityError as exc:
            await self.db.rollback()
            if "uq_current_finding_draft" in str(
                exc.orig
            ) or "UNIQUE constraint failed: finding_drafts.author_id" in str(exc.orig):
                raise _conflict() from exc
            raise
        result = self._draft(row)
        await self.db.commit()
        return result

    async def submit(self, key: UUID, reviewer: UUID) -> RequestRead:
        draft = self._draft(await self._owned(key))
        return await self.send(
            SendRequest(
                entity_id=draft.evidence.entity_id,
                pin=draft.evidence.pin,
                fingerprint=draft.fingerprint,
                focus=draft.evidence.focus,
                reason=draft.reason,
                proposal=draft.proposal,
                reviewer_id=reviewer,
            ),
            draft_version=key,
        )

    async def send(self, data: SendRequest, *, draft_version: UUID | None = None) -> RequestRead:
        await self.journal.check_reviewer(data.reviewer_id)
        item = FindingRequest(
            author_id=self.actor,
            reviewer_id=data.reviewer_id,
            revision_id=data.pin.revision,
            reason=data.reason,
            proposal=data.proposal,
            evidence=await self._verified(data),
        )
        self.db.add(item)
        try:
            await self.db.flush()
        except IntegrityError as exc:
            await self.db.rollback()
            if "uq_open_finding_request" in str(
                exc.orig
            ) or "UNIQUE constraint failed: finding_requests.author_id" in str(exc.orig):
                raise _conflict() from exc
            raise
        if draft_version:
            await self._finish(draft_version, item.id)
        result = self._read(item)
        await self.db.commit()
        return result

    async def reply(self, key: UUID, data: Reply) -> RequestRead:
        # A reply only addresses the frozen request, even if the public graph has since changed.
        item = await self.db.scalar(
            update(FindingRequest)
            .where(
                FindingRequest.id == key,
                FindingRequest.reviewer_id == self.actor,
                FindingRequest.answered_at.is_(None),
            )
            .values(response=data.response, answered_at=datetime.now(timezone.utc))
            .returning(FindingRequest)
        )
        if item is None:
            raise AppException(404, ErrorCode.NOT_FOUND, "Open request unavailable")
        result = self._read(item)
        await self.db.commit()
        return result
