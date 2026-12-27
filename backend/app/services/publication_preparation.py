"""Start a private physician draft directly from an imported publication."""

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.llm.base import LLMError
from app.models.source_revision import SourceRevision
from app.schemas.physician_preparation import (
    AbstractPreview,
    PublicationPlan,
    PublicationQuestion,
    TopicChoice,
)
from app.schemas.research_graph import FindingRef, GraphCreate, GraphSnapshot
from app.services.abstract_location import (
    MAX_IMPORT_PREFIX,
    ImportedAbstract,
    candidate_text,
    imported_abstract,
)
from app.services.document_extraction_processing import build_extraction_preview
from app.services.inference.claims import statement_kind
from app.services.inference_service import InferenceService
from app.services.physician_preparation import Anchor, anchor, bind_abstracts, generate
from app.services.publication_passages import digest
from app.services.relation_service import RelationService
from app.services.research_graph import ChangedEvidence, _snapshot
from app.services.research_review import ResearchReviewService
from app.utils.errors import AppException, ErrorCode, LLMServiceUnavailableException


async def _abstract(db: AsyncSession, source: UUID, revision: UUID) -> ImportedAbstract | None:
    sr = SourceRevision
    row = (
        await db.execute(
            select(
                sr.title,
                sr.url,
                sr.source_metadata,
                sr.document_file_name,
                func.substr(sr.document_text, 1, MAX_IMPORT_PREFIX + 1).label("prefix"),
            ).where(
                sr.source_id == source,
                sr.id == revision,
                sr.is_current.is_(True),
                sr.status == "confirmed",
                sr.document_format == "txt",
                sr.url.like("https://pubmed.ncbi.nlm.nih.gov/%"),
            )
        )
    ).one_or_none()
    if not row:
        return None
    return imported_abstract(
        revision=revision,
        title=row.title,
        url=row.url,
        metadata=row.source_metadata,
        filename=row.document_file_name,
        prefix=row.prefix,
    )


async def extract_abstract(
    journal: ResearchReviewService, source_id: UUID, revision: UUID
) -> AbstractPreview:
    """Stage original AI output. Offer only verbatim findings for explicit graph insertion."""
    plan, _ = await publication_plan(journal, source_id)
    if plan.extract_revision != revision:
        raise ChangedEvidence()
    db = journal.db
    abstract = await _abstract(db, source_id, revision)
    if not abstract:
        raise ChangedEvidence()
    try:
        preview = await build_extraction_preview(
            db, source_id=source_id, text=abstract.text, commit=False
        )
    except LLMError as error:
        raise LLMServiceUnavailableException() from error
    if await _abstract(db, source_id, revision) != abstract:
        raise ChangedEvidence()

    accepted = []
    for relation in preview.relations:
        context = relation.evidence_context
        if not context or context.statement_kind != "finding":
            continue
        # A model paraphrase is not a quotation. Check the original span independently.
        text = candidate_text({"assertion_text": relation.text_span})
        if not text or len(text) > 500 or not abstract.bounds(text):
            continue
        accepted.append(
            relation.model_copy(
                update={
                    "evidence_context": context.model_copy(update={"assertion_text": text}),
                }
            )
        )
    slugs = {role.entity_slug for relation in accepted for role in relation.roles}
    entities = [e for e in preview.entities if e.slug in slugs]
    selection = preview.model_copy(
        update={
            "entities": entities,
            "entity_count": len(entities),
            "relations": accepted,
            "relation_count": len(accepted),
            "link_suggestions": [s for s in preview.link_suggestions if s.extracted_slug in slugs],
        }
    )
    await db.commit()
    return AbstractPreview(preview=selection, omitted=len(preview.relations) - len(accepted))


async def publication_plan(
    journal: ResearchReviewService, source_id: UUID
) -> tuple[PublicationPlan, list[Anchor]]:
    edition = (
        await journal.db.execute(
            select(SourceRevision.id, SourceRevision.title).where(
                SourceRevision.source_id == source_id,
                SourceRevision.is_current.is_(True),
                SourceRevision.status == "confirmed",
            )
        )
    ).one_or_none()
    if not edition:
        raise AppException(404, ErrorCode.NOT_FOUND, "Publication unavailable")
    rows = await RelationService(journal.db).list_by_source(source_id)
    findings = sorted((r for r in rows if statement_kind(r) == "finding"), key=lambda r: r.id)
    eligible = [a for r in findings if (a := anchor(r))]
    conflicts = sum(1 for r in findings if r.passage and r.passage.assessment == "conflict")
    # Graphs are scoped to one participant. Offer each distinct selection once.
    members: dict[UUID, set[UUID]] = {}
    labels = {}
    for item in eligible:
        if item.source_revision != edition.id:
            raise ChangedEvidence()
        for role in item.row.roles:
            if role.entity_slug:
                members.setdefault(role.entity_id, set()).add(item.row.id)
                rank = (role.role_type != "agent", role.entity_slug)
                labels[role.entity_id] = min(rank, labels.get(role.entity_id, rank))
    choices = []
    seen = set()
    for topic in sorted(members, key=lambda k: (-len(members[k]), labels[k], k)):
        group = frozenset(members[topic])
        if group not in seen:
            choices.append(TopicChoice(id=topic, label=labels[topic][1], count=len(group)))
            seen.add(group)
    fingerprint = digest(
        {
            "edition": str(edition.id),
            "findings": [
                [
                    str(r.id),
                    sorted(str(role.relation_revision_id) for role in r.roles),
                    r.passage.model_dump(mode="json") if r.passage else None,
                    r.abstract_match.model_dump(mode="json") if r.abstract_match else None,
                ]
                for r in findings
            ],
            "topics": [c.model_dump(mode="json") for c in choices],
        }
    )
    abstracts = sum(item.abstract for item in eligible)
    extract_revision = None
    if not findings and await _abstract(journal.db, source_id, edition.id):
        extract_revision = edition.id
    return PublicationPlan(
        title=edition.title,
        extract_revision=extract_revision,
        topics=choices,
        fingerprint=fingerprint,
        missing=len(findings) - len(eligible) - conflicts,
        conflicts=conflicts,
        passages=len(eligible) - abstracts,
        abstracts=abstracts,
    ), eligible


async def start_from_publication(
    journal: ResearchReviewService, source_id: UUID, data: PublicationQuestion
) -> GraphSnapshot:
    plan, eligible = await publication_plan(journal, source_id)
    if (
        plan.fingerprint != data.fingerprint
        or plan.conflicts
        or not any(c.id == data.topic for c in plan.topics)
    ):
        raise ChangedEvidence()
    rows = [a for a in eligible if any(role.entity_id == data.topic for role in a.row.roles)]
    if not 1 <= len(rows) <= 8:
        raise ChangedEvidence()
    reading = await InferenceService(journal.db).infer_for_entity(data.topic)
    claims = {
        rid: claim.claim_id for claim in reading.claim_inferences for rid in claim.relation_ids
    }
    if any(item.row.id not in claims for item in rows):
        raise ChangedEvidence()
    pins = [
        FindingRef(claim=claims[a.row.id], relation=a.row.id, source=source_id, revision=a.revision)
        for a in rows
    ]
    journal.graphs.validate_pins(reading, pins)
    await journal.db.commit()
    run = await generate(data, rows, journal.actor)
    # No empty graph on provider failure or drift. Save a held response for audit.
    current, _ = await publication_plan(journal, source_id)
    if current.fingerprint != plan.fingerprint:
        raise ChangedEvidence()
    graph, revision = await journal.graphs.stage_graph(
        GraphCreate(name=data.question[:120], entity_id=data.topic, pins=pins)
    )
    snapshot = _snapshot(graph, revision)
    context, flagged, _ = await journal.evidence(snapshot)
    if flagged:
        raise ChangedEvidence()
    bind_abstracts(context, rows)
    run.revision_id = revision.id
    run.context = context
    journal.db.add(run)
    await journal.db.commit()
    return snapshot
