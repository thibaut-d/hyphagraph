from sqlalchemy import case, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.schemas.search import RelationSearchResult, SearchFilters

from .common import (
    QueryPart,
    build_snippet,
    equals,
    fetch_ranked_page,
    fold,
    has_phrase,
    in_fields,
    json_text,
    matches_parts,
)


async def search_relations(
    db: AsyncSession, filters: SearchFilters, parts: list[QueryPart]
) -> tuple[list[RelationSearchResult], int]:
    phrase = fold(filters.query)
    kind, notes = RelationRevision.kind, json_text(RelationRevision.notes)

    base_query = (
        select(Relation, RelationRevision)
        .join(RelationRevision, Relation.id == RelationRevision.relation_id)
        .where(RelationRevision.is_current == True)
        .where(RelationRevision.status == "confirmed")
        .where(Relation.is_rejected == False)
        .where(matches_parts(parts, in_fields(kind, notes)))
    )

    relevance_score = case(
        (equals(kind, phrase), 1.0),
        (has_phrase(kind, phrase), 0.8),
        (has_phrase(notes, phrase), 0.6),
        else_=0.5,
    )

    rows, total = await fetch_ranked_page(
        db,
        base_query=base_query,
        row_id=Relation.id,
        relevance_score=relevance_score,
        order_by=(relevance_score.desc(), Relation.created_at.desc(), Relation.id),
        limit=filters.limit,
        offset=filters.offset,
    )

    if not rows:
        return [], total

    # Batch-load roles (DF-SCH-M3: single query instead of N+1)
    revision_ids = [revision.id for (_, revision, _) in rows]
    roles_stmt = select(
        RelationRoleRevision.relation_revision_id,
        RelationRoleRevision.entity_id,
    ).where(RelationRoleRevision.relation_revision_id.in_(revision_ids))
    roles_result = await db.execute(roles_stmt)
    roles_by_revision: dict = {}
    for revision_id, entity_id in roles_result.all():
        roles_by_revision.setdefault(revision_id, []).append(entity_id)

    results = [
        RelationSearchResult(
            id=relation.id,
            type="relation",
            title=revision.kind or "Relation",
            **build_snippet(revision.notes, filters.language),
            relevance_score=float(score) if score else 0.5,
            kind=revision.kind,
            source_id=relation.source_id,
            entity_ids=roles_by_revision.get(revision.id, []),
            direction=revision.direction,
        )
        for relation, revision, score in rows
    ]

    return results, total
