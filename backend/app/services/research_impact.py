"""Batch comparison of a visible selection and its frozen review boundary."""

from collections import defaultdict
from uuid import UUID

from sqlalchemy import Text, cast, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.models.relation_revision import RelationRevision
from app.models.research_graph import (
    FindingRequest,
    ResearchGraphRevision,
    ResearchReview,
    SelectionReading,
)
from app.models.source_revision import SourceRevision
from app.schemas.research_graph import EvidenceChange
from app.utils.datetime import utc


async def source_versions(db: AsyncSession, sources: set[UUID]) -> dict[str, str]:
    rows = await db.execute(
        select(SourceRevision.source_id, SourceRevision.id).where(
            SourceRevision.source_id.in_(sources),
            SourceRevision.is_current.is_(True),
            SourceRevision.status == "confirmed",
        )
    )
    return {str(source): str(version) for source, version in rows}


async def changes_for(
    db: AsyncSession, versions: list[ResearchGraphRevision]
) -> dict[UUID, list[EvidenceChange]]:
    """Inspect only already-authorized revisions. Never infer a missing historical edition."""
    if not versions:
        return {}
    ids = [v.id for v in versions]
    contexts = dict(
        (
            await db.execute(
                select(ResearchReview.revision_id, ResearchReview.context).where(
                    ResearchReview.revision_id.in_(ids)
                )
            )
        ).all()
    )
    legacy = [v.id for v in versions if v.source_versions is None and v.id not in contexts]
    historical = defaultdict(dict)
    if legacy:
        rows = await db.execute(
            select(SelectionReading.revision_id, FindingRequest.evidence)
            .join(FindingRequest, FindingRequest.id == SelectionReading.request_id)
            .where(SelectionReading.revision_id.in_(legacy))
        )
        for key, evidence in rows:
            historical[key][evidence["pin"]["source"]] = evidence["source_revision"]
    boundaries = {}
    sources = set()
    relations = set()
    for version in versions:
        editions = version.source_versions or historical[version.id]
        boundary = contexts.get(version.id)
        if boundary is None:
            boundary = [
                dict(pin, source_revision=editions.get(pin["source"])) for pin in version.pins
            ]
        boundaries[version.id] = boundary
        sources.update(UUID(row["source"]) for row in boundary)
        relations.update(UUID(row["relation"]) for row in boundary)

    current = await source_versions(db, sources)
    relation_map = {
        str(r): str(v)
        for r, v in await db.execute(
            select(RelationRevision.relation_id, RelationRevision.id).where(
                RelationRevision.relation_id.in_(relations),
                RelationRevision.is_current.is_(True),
                RelationRevision.status == "confirmed",
            )
        )
    }

    # Keep one reason per publication and selection, even with multiple outcomes.
    groups = {}
    old_ids = set()
    for version in versions:
        selected = {p["relation"] for p in version.pins}
        for row in boundaries[version.id]:
            source = row["source"]
            old = row.get("source_revision")
            latest = current.get(source)
            changed_source = latest is None or (old and old != latest)
            rid = row["relation"]
            changed_relation = relation_map.get(rid) != row["revision"]
            if not changed_source and not changed_relation:
                continue
            if old:
                old_ids.add(UUID(old))
            change = groups.setdefault(
                (version.id, source),
                EvidenceChange(source_id=UUID(source), previous=old, current=latest),
            )
            items = change.selected if rid in selected else change.omitted
            if UUID(rid) not in items:
                items.append(UUID(rid))
            if changed_relation:
                change.finding_changed = True
                if rid in selected:
                    change.reselect = True
            if not latest and rid in selected:
                change.reselect = True

    if not groups:
        return {}
    old = aliased(SourceRevision)
    new = aliased(SourceRevision)
    # Compare in SQL, avoiding document text in responses or in the inbox process.
    rows = await db.execute(
        select(
            old.id,
            old.source_id,
            old.title,
            old.year,
            old.created_at,
            new.created_at,
            old.document_text.is_distinct_from(new.document_text),
            cast(old.summary, Text).is_distinct_from(cast(new.summary, Text)),
            old.title.is_distinct_from(new.title)
            | old.year.is_distinct_from(new.year)
            | old.url.is_distinct_from(new.url)
            | cast(old.authors, Text).is_distinct_from(cast(new.authors, Text)),
            old.trust_level.is_distinct_from(new.trust_level)
            | old.calculated_trust_level.is_distinct_from(new.calculated_trust_level),
        )
        .outerjoin(
            new,
            (new.source_id == old.source_id)
            & new.is_current.is_(True)
            & (new.status == "confirmed"),
        )
        .where(old.id.in_(old_ids), old.source_id.in_(sources))
    )
    details = {
        (i, source): (title, year, then, now, doc, summary, bib, quality)
        for i, source, title, year, then, now, doc, summary, bib, quality in rows
    }
    result = defaultdict(list)
    for (key, _), change in groups.items():
        info = details.get((change.previous, change.source_id))
        if info:
            change.title, change.year, previous_date, current_date, *flags = info
            change.previous_date = utc(previous_date)
            change.current_date = utc(current_date) if current_date else None
            if change.current and change.previous != change.current:
                change.fields = [
                    label
                    for label, flag in zip(
                        ("document", "abstract", "bibliography", "quality"), flags, strict=True
                    )
                    if flag
                ]
        result[key].append(change)
    return dict(result)
