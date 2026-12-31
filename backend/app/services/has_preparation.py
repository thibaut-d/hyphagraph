"""Private preparation from indexed HAS guidance. No study claim or graph vote."""

from collections import defaultdict
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.has_publication import HasPublication
from app.models.long_running_job import LongRunningJob, LongRunningJobKind, LongRunningJobStatus
from app.models.source_revision import SourceRevision
from app.schemas.physician_preparation import (
    DocumentSpan,
    GuidanceItem,
    GuidancePlan,
    GuidanceQuestion,
    GuidanceSource,
    Preparation,
    PublicationPlan,
)
from app.schemas.relation import RelationRead
from app.schemas.research_review import PublicationRef
from app.services.inference.claims import statement_kind
from app.services.long_running_job_service import utcnow
from app.services.physician_preparation import Anchor, generate
from app.services.preparation_text import HAS_INDEX
from app.services.publication_passages import digest
from app.services.relation_service import RelationService
from app.services.research_graph import ChangedEvidence, utc
from app.services.research_review import ResearchReviewService


def _editions():
    return select(SourceRevision).where(
        SourceRevision.is_current.is_(True),
        SourceRevision.status == "confirmed",
        SourceRevision.kind == "guideline",
        SourceRevision.url.in_(HAS_INDEX.keys()),
    )


async def has_sources(db: AsyncSession) -> list[GuidanceSource]:
    rows = await db.execute(
        _editions()
        .with_only_columns(SourceRevision.source_id, SourceRevision.title, SourceRevision.url)
        .order_by(SourceRevision.title)
    )
    return [
        GuidanceSource(id=s.source_id, title=s.title, edition=HAS_INDEX[s.url]["edition"])
        for s in rows
    ]


def _anchors(source: SourceRevision, rows: list[RelationRead]) -> list[Anchor]:
    """Resolve the imported locator and exact text, never the graph's French paraphrase."""
    index = HAS_INDEX[source.url]
    blocks: dict[str, list[str]] = defaultdict(list)
    for block in (source.document_text or "").split("\n\n"):
        header, _, text = block.partition("\n")
        blocks[header].append(text)
    by_key: dict[str, list[RelationRead]] = defaultdict(list)
    for row in rows:
        key = (row.scope or {}).get("guidance_key")
        if isinstance(key, str):
            by_key[key].append(row)

    anchors = []
    for label, (page, start, expected) in index["entries"].items():
        link = f"{source.url}#page={page}"
        excerpts = blocks[f"{label} · {link}"]
        matches = by_key[f"{index['key']}/{label}"]
        if len(excerpts) != 1 or len(matches) != 1:
            continue
        row, excerpt = matches[0], excerpts[0]
        scope = row.scope or {}
        grade = scope.get("guidance_grade") or ""
        versions = {role.relation_revision_id for role in row.roles}
        if (
            row.source_id != source.source_id
            or row.status != "confirmed"
            or row.kind != "other"
            or row.direction is not None
            or row.passage is not None
            or statement_kind(row) != "background"
            or scope.get("guidance_type") != "guideline"
            or scope.get("passage_url") != link
            or len(versions) != 1
            or None in versions
            or digest([scope.get("guidance_digest"), grade, excerpt]) != expected
        ):
            continue
        locator = f"HAS · {index['edition']} · {label} · p. {page}"
        span = DocumentSpan(
            kind="has",
            sha256=index["sha256"],
            start=start,
            end=start + len(excerpt),
            excerpt=excerpt,
        )
        anchors.append(
            Anchor(
                row,
                versions.pop(),
                source.id,
                excerpt,
                locator + (f" · {grade}" if grade else ""),
                link,
                False,
                span,
            )
        )
    return anchors


def _read(job: LongRunningJob, fingerprint: str) -> Preparation:
    if job.request_payload["fingerprint"] != fingerprint:
        return Preparation(issue="changed", document_only=True)
    result = job.result_payload
    if result is None or job.finished_at is None:
        raise ChangedEvidence()
    return Preparation(
        document_only=True,
        run_id=job.id,
        question=job.request_payload["question"],
        created_at=utc(job.finished_at),
        model=result["model"],
        proposal=result["proposal"],
        issue=None if result["proposal"] else "unsupported",
    )


async def has_plan(
    journal: ResearchReviewService, source_id: UUID, *, restore: bool = True
) -> tuple[PublicationPlan, list[Anchor]]:
    db = journal.db
    source = (
        await db.scalars(
            _editions()
            .where(SourceRevision.source_id == source_id)
            .execution_options(populate_existing=True)
        )
    ).one_or_none()
    if not source:
        raise ChangedEvidence()
    rows = await RelationService(db).list_by_source(source_id)
    anchors = _anchors(source, rows)
    fingerprint = digest(
        [
            str(source.id),
            source.url,
            [[str(a.row.id), str(a.revision), a.locator, a.document.model_dump()] for a in anchors],
        ]
    )
    guidance = GuidancePlan(
        items=[
            GuidanceItem(relation=a.row.id, locator=a.locator, excerpt=a.excerpt, url=a.url)
            for a in anchors
        ]
    )
    if restore:
        job = await db.scalar(
            select(LongRunningJob)
            .where(
                LongRunningJob.kind == LongRunningJobKind.HAS_PREPARATION,
                LongRunningJob.source_id == source_id,
                LongRunningJob.user_id == journal.actor,
                LongRunningJob.status == LongRunningJobStatus.SUCCEEDED,
            )
            .order_by(LongRunningJob.finished_at.desc(), LongRunningJob.id.desc())
            .limit(1)
        )
        if job:
            guidance.latest = _read(job, fingerprint)
            if guidance.latest.issue != "changed":
                guidance.selected = job.request_payload["relations"]
                last = await db.scalar(
                    select(HasPublication)
                    .where(
                        HasPublication.run_id == job.id,
                        HasPublication.publisher_id == journal.actor,
                    )
                    .order_by(HasPublication.number.desc())
                    .limit(1)
                )
                if last and not last.withdrawn_at:
                    guidance.publication = PublicationRef.model_validate(last)
                elif last:
                    guidance.correction = last.correction
    return PublicationPlan(
        title=source.title,
        fingerprint=fingerprint,
        topics=[],
        guidance=guidance,
        missing=len(HAS_INDEX[source.url]["entries"]) - len(anchors),
        passages=0,
        abstracts=0,
        conflicts=0,
    ), anchors


async def prepare_guidance(
    journal: ResearchReviewService, source_id: UUID, data: GuidanceQuestion
) -> Preparation:
    plan, anchors = await has_plan(journal, source_id, restore=False)
    by_id = {a.row.id: a for a in anchors}
    if (
        data.fingerprint != plan.fingerprint
        or len(set(data.relations)) != len(data.relations)
        or not set(data.relations) <= by_id.keys()
    ):
        raise ChangedEvidence()
    selected = [by_id[r] for r in data.relations]
    db = journal.db
    await db.commit()
    started = utcnow()
    run = await generate(data, selected, journal.actor)
    # Store only completed responses. A stale response stays in the private audit
    # record, but must never resurface as a current draft.
    job = LongRunningJob(
        kind=LongRunningJobKind.HAS_PREPARATION,
        user_id=journal.actor,
        source_id=source_id,
        status=LongRunningJobStatus.SUCCEEDED,
        started_at=started,
        finished_at=utcnow(),
        request_payload={
            **data.model_dump(mode="json"),
            "source_revision": str(selected[0].source_revision),
            "revisions": [str(a.revision) for a in selected],
        },
        result_payload=dict(
            model=run.model,
            prompt_sha256=run.prompt_sha256,
            original=run.original,
            proposal=run.proposal,
        ),
    )
    db.add(job)
    await db.commit()
    current, _ = await has_plan(journal, source_id, restore=False)
    if current.fingerprint != plan.fingerprint:
        raise ChangedEvidence()
    return _read(job, current.fingerprint)
