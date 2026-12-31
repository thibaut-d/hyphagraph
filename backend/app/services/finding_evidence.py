"""Resolve documentary context identically at request, selection, and clearance time."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.source_revision import SourceRevision
from app.schemas.finding_request import Evidence, RecordedContext, Target
from app.schemas.relation import RelationRead
from app.services.research_graph import ChangedEvidence


def _text(value: object) -> str | None:
    return value if isinstance(value, str) and value.strip() else None


async def current_evidence(db: AsyncSession, target: Target, row: RelationRead) -> Evidence:
    pin = target.pin
    source = await db.scalar(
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
    return evidence
