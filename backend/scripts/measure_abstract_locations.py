"""Read-only coverage of the same publication locations delivered by the API."""

import asyncio
import json
from collections import Counter
from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.orm import selectinload

from app.database import AsyncSessionLocal
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.source_revision import SourceRevision
from app.services.inference.read_models import relation_reads


async def measure():
    counts = Counter()
    sources: set[UUID] = set()
    matched: set[UUID] = set()
    articles: set[UUID] = set()
    async with AsyncSessionLocal() as db:
        await db.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"))
        query = (
            select(Relation)
            .join(RelationRevision, RelationRevision.relation_id == Relation.id)
            .join(SourceRevision, SourceRevision.source_id == Relation.source_id)
            .where(
                Relation.is_rejected.is_(False),
                RelationRevision.is_current.is_(True),
                RelationRevision.status == "confirmed",
                SourceRevision.is_current.is_(True),
                SourceRevision.status == "confirmed",
            )
            .options(
                selectinload(
                    Relation.revisions.and_(RelationRevision.is_current.is_(True))
                ).selectinload(RelationRevision.roles)
            )
            .order_by(Relation.id)
            .limit(400)
        )
        cursor = None
        while True:
            page = query if cursor is None else query.where(Relation.id > cursor)
            relations = (await db.scalars(page)).all()
            if not relations:
                break
            cursor = relations[-1].id
            readings = await relation_reads(db, relations)
            counts["relations"] += len(relations)
            counts["unreadable"] += len(relations) - len(readings)
            sources.update(r.source_id for r in relations)
            for record in readings:
                if record.passage:
                    counts["catalogue"] += 1
                elif record.abstract_match:
                    counts["abstract_matches"] += 1
                    matched.add(record.source_id)
                    if record.evidence_context.get("statement_kind") == "finding":
                        counts["matched_findings"] += 1
                elif ref := record.transcription_ref:
                    if hit := ref.article:
                        articles.add(record.source_id)
                        counts["xml_" + hit.kind] += 1
                        if hit.column:
                            counts["xml_exact_cell"] += 1
                    elif ref.ambiguous:
                        counts["ambiguous"] += 1
                    else:
                        counts["transcriptions_only"] += 1
                else:
                    counts["unlocated"] += 1
        await db.rollback()
    return dict(
        counts,
        sources_with_relations=len(sources),
        sources_with_matches=len(matched),
        sources_with_xml_matches=len(articles),
    )


if __name__ == "__main__":
    print(json.dumps(asyncio.run(measure()), sort_keys=True))
