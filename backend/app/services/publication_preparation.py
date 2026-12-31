"""Start a private physician draft directly from an imported publication."""

from uuid import UUID

from sqlalchemy import select

from app.llm.base import LLMError
from app.models.source_revision import SourceRevision
from app.schemas.physician_preparation import (
    ExtractionPreview,
    PublicationPlan,
    PublicationQuestion,
    TopicChoice,
)
from app.schemas.research_graph import FindingRef, GraphCreate, GraphSnapshot
from app.services.abstract_location import ImportedAbstract
from app.services.document_extraction_processing import build_extraction_preview
from app.services.has_preparation import has_plan
from app.services.inference.claims import statement_kind
from app.services.inference_service import InferenceService
from app.services.physician_preparation import Anchor, bind_anchors, generate, resolve_anchors
from app.services.preparation_text import (
    DOCUMENT_KINDS,
    HAS_INDEX,
    StoredText,
    exact_finding,
    preparation_texts,
)
from app.services.publication_passages import digest
from app.services.relation_service import RelationService
from app.services.research_graph import ChangedEvidence, _snapshot
from app.services.research_review import ResearchReviewService
from app.utils.errors import AppException, ErrorCode, LLMServiceUnavailableException


async def extract_publication_text(
    journal: ResearchReviewService, source_id: UUID, revision: UUID
) -> ExtractionPreview:
    """Stage original AI output. Offer only verbatim findings for explicit graph insertion."""
    plan, _ = await publication_plan(journal, source_id)
    if plan.extract_revision != revision:
        raise ChangedEvidence()
    db = journal.db
    document = (await preparation_texts(db, {source_id})).get(source_id)
    if not document or document.revision != revision:
        raise ChangedEvidence()
    try:
        preview = await build_extraction_preview(
            db, source_id=source_id, text=document.text, commit=False
        )
    except LLMError as error:
        raise LLMServiceUnavailableException() from error
    if (await preparation_texts(db, {source_id})).get(source_id) != document:
        raise ChangedEvidence()

    accepted = []
    for relation in preview.relations:
        context = relation.evidence_context
        if not context or context.statement_kind != "finding":
            continue
        # A model paraphrase is not a quotation. Check the original span independently.
        text = exact_finding(document, relation.text_span)
        if not text:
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
    return ExtractionPreview(preview=selection, omitted=len(preview.relations) - len(accepted))


async def publication_plan(
    journal: ResearchReviewService, source_id: UUID
) -> tuple[PublicationPlan, list[Anchor]]:
    edition = (
        await journal.db.execute(
            select(
                SourceRevision.id,
                SourceRevision.title,
                SourceRevision.url,
                SourceRevision.kind,
                SourceRevision.document_text.is_(None).label("empty"),
            ).where(
                SourceRevision.source_id == source_id,
                SourceRevision.is_current.is_(True),
                SourceRevision.status == "confirmed",
            )
        )
    ).one_or_none()
    if not edition:
        raise AppException(404, ErrorCode.NOT_FOUND, "Publication unavailable")
    if edition.url in HAS_INDEX:
        return await has_plan(journal, source_id)
    rows = await RelationService(journal.db).list_by_source(source_id)
    findings = sorted((r for r in rows if statement_kind(r) == "finding"), key=lambda r: r.id)
    eligible = await resolve_anchors(journal.db, findings)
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
            "documents": [
                [str(a.row.id), a.document.model_dump(), a.locator, a.url]
                for a in eligible
                if a.document
            ],
        }
    )
    abstracts = sum(item.abstract for item in eligible)
    documents = sum(item.document is not None for item in eligible)
    extract = None
    if not eligible and not conflicts and not edition.empty:
        original = (await preparation_texts(journal.db, {source_id})).get(source_id)
        if (
            original
            and original.revision == edition.id
            and (not findings or isinstance(original, StoredText))
        ):
            extract = original
    return PublicationPlan(
        title=edition.title,
        extract_revision=extract.revision if extract else None,
        extract_kind="abstract"
        if isinstance(extract, ImportedAbstract)
        else extract.kind
        if extract
        else None,
        can_attach=edition.empty
        and edition.kind in DOCUMENT_KINDS
        and not eligible
        and not conflicts,
        documents=documents,
        topics=choices,
        fingerprint=fingerprint,
        missing=len(findings) - len(eligible) - conflicts,
        conflicts=conflicts,
        passages=len(eligible) - abstracts - documents,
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
    bind_anchors(context, rows)
    run.revision_id = revision.id
    run.context = context
    journal.db.add(run)
    await journal.db.commit()
    return snapshot
