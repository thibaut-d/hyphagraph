"""Compare frozen evidence only within the actor's explicit review grant."""

from uuid import UUID

from sqlalchemy import select

from app.models.relation_revision import RelationRevision
from app.models.research_graph import EvidenceOpinion, ResearchReview
from app.models.source_revision import SourceRevision
from app.models.user import User
from app.schemas.evidence_comparison import (
    Boundary,
    EvidenceComparison,
    Extraction,
    FindingDiff,
    FindingPair,
    ImportDiff,
    Opinion,
    RecordedOpinion,
)
from app.services.publication_passages import digest
from app.services.research_graph import utc
from app.services.research_review import ResearchReviewService, _conflict, _missing


def compare_imports(old: str | None, new: str | None) -> tuple[ImportDiff, ImportDiff]:
    """Bound the span between common ends. Interior unchanged lines may be included."""
    a, b = old or "", new or ""
    start = end = 0
    limit = min(len(a), len(b))
    while start < limit and a[start] == b[start]:
        start += 1
    while end < limit - start and a[-1 - end] == b[-1 - end]:
        end += 1

    def span(value: str | None) -> ImportDiff:
        size = len(value) if value is not None else None
        length = (size or 0) - start - end
        return ImportDiff(
            length=size,
            changed_length=length,
            excerpt=(value or "")[start : start + min(length, 800)],
        )

    return span(old), span(new)


def extraction(row: RelationRevision | None) -> Extraction | None:
    if not row:
        return None
    scope = row.scope or {}
    context = scope.get("evidence_context") or {}

    def text(value: object) -> str | None:
        return value if isinstance(value, str) and value.strip() else None

    return Extraction(
        assertion=text(context.get("assertion_text")),
        statistic=text(context.get("statistical_support")),
        measure=text(scope.get("outcome_measure")),
        timeframe=text(scope.get("timeframe")),
        direction=row.direction,
        comparator=text(scope.get("comparator")),
        population=text(scope.get("population")),
    )


async def compare(
    journal: ResearchReviewService, review_id: UUID, source: UUID, command: Opinion | None = None
) -> EvidenceComparison:
    db = journal.db
    query = select(ResearchReview).where(ResearchReview.id == review_id)
    if command:
        query = (
            query.join(User, User.id == ResearchReview.reviewer_id)
            .where(User.id == journal.actor, User.is_verified.is_(True), User.is_active.is_(True))
            .with_for_update(of=ResearchReview)
        )
    review = await db.scalar(query)
    if not review:
        raise _missing()
    item = await journal.read(review_id)
    change = next((c for c in item.version.changes if c.source_id == source), None)
    if not change or not change.previous or not change.current:
        raise _missing()
    documents = select(SourceRevision).where(
        SourceRevision.source_id == source,
        SourceRevision.id.in_([change.previous, change.current]),
    )
    if command:
        documents = documents.with_for_update(read=True)
    editions = {s.id: s for s in await db.scalars(documents)}
    old, new = editions.get(change.previous), editions.get(change.current)
    if not old or not new or not new.is_current or new.status != "confirmed":
        raise _conflict()

    pins = {
        UUID(p["relation"]): UUID(p["revision"])
        for p in review.context
        if p["source"] == str(source) and p["source_revision"] == str(old.id)
    }
    if not pins:
        raise _missing()
    query_rows = select(RelationRevision).where(
        RelationRevision.relation_id.in_(pins),
        RelationRevision.is_current.is_(True) | RelationRevision.id.in_(pins.values()),
    )
    if command:
        query_rows = query_rows.with_for_update(read=True)
    rows = (await db.scalars(query_rows)).all()
    prior = {r.id: r for r in rows}
    live = {r.relation_id: r for r in rows if r.is_current and r.status == "confirmed"}
    selected = {pin.relation for pin in item.version.pins}
    pairs = []
    findings = []
    for rid in sorted(pins, key=lambda rid: (rid not in selected, rid)):
        current = live.get(rid)
        pair = FindingPair(
            relation=rid,
            previous=pins[rid],
            current=current.id if current else None,
            selected=rid in selected,
        )
        pairs.append(pair)
        before = extraction(prior.get(pair.previous))
        assertion = before.assertion if before else None

        def match(body: str | None) -> bool | None:
            return assertion in body if assertion and body else None

        findings.append(
            FindingDiff(
                **pair.model_dump(),
                before=before,
                after=extraction(current),
                matched_before=match(old.document_text),
                matched_after=match(new.document_text),
            )
        )
    shared = next((card for card in item.cards if card.submitted_at), None)
    boundary = Boundary(
        source=source,
        previous=old.id,
        current=new.id,
        findings=pairs,
        draft=shared.id if shared else None,
    )
    previous = next((o for o in item.opinions if o.boundary == boundary), None)
    frozen = boundary.model_dump(mode="json")
    token = digest([str(review_id), frozen, previous.token if previous else None])
    before_span, after_span = compare_imports(old.document_text, new.document_text)
    result = EvidenceComparison(
        token=token,
        boundary=boundary,
        before=before_span,
        after=after_span,
        findings=findings,
        opinion=previous,
    )
    if command:
        if command.token != token or (command.card is None) != (shared is None):
            raise _conflict()
        record = EvidenceOpinion(
            review_id=review_id, actor_id=journal.actor, boundary=frozen, **command.model_dump()
        )
        db.add(record)
        await db.flush()
        result.opinion = RecordedOpinion.model_validate(record)
        result.opinion.created_at = utc(record.created_at)
        result.token = digest([str(review_id), frozen, record.token])
        await db.commit()
    return result
