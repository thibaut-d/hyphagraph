"""Private questions about one extracted statement. No graph or card writes."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError

from app.models.research_graph import FindingRequest
from app.models.source_revision import SourceRevision
from app.schemas.finding_request import (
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

    async def send(self, data: SendRequest) -> RequestRead:
        await self.journal.check_reviewer(data.reviewer_id)
        preview = await self.preview(data)
        if preview.fingerprint != data.fingerprint:
            raise ChangedEvidence()
        # The author can choose a field, never supply the original value or source.
        if data.focus and not getattr(preview.evidence.context, data.focus, None):
            raise ChangedEvidence()
        item = FindingRequest(
            author_id=self.actor,
            reviewer_id=data.reviewer_id,
            revision_id=data.pin.revision,
            reason=data.reason,
            proposal=data.proposal,
            evidence=preview.evidence.model_copy(update={"focus": data.focus}).model_dump(
                mode="json"
            ),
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
