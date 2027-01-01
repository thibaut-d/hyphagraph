from uuid import UUID

from sqlalchemy import case, exists, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.schemas.search import EntitySearchResult, SearchFilters

from .common import (
    QueryPart,
    build_snippet,
    equals,
    execute_ranked_query,
    fold,
    has_phrase,
    in_fields,
    json_text,
    matches_parts,
)


async def search_entities(
    db: AsyncSession, filters: SearchFilters
) -> tuple[list[EntitySearchResult], int]:
    phrase = fold(filters.query)
    parts = [QueryPart((word,)) for word in phrase.split()]
    slug, summary, term = (
        EntityRevision.slug,
        json_text(EntityRevision.summary),
        EntityTerm.term,
    )

    def any_term(condition):
        return exists().where(EntityTerm.entity_id == Entity.id, condition(term))

    def in_entity(condition):
        return or_(condition(slug), condition(summary), any_term(condition))

    base_query = (
        select(Entity, EntityRevision)
        .join(EntityRevision, Entity.id == EntityRevision.entity_id)
        .where(EntityRevision.is_current == True)
        .where(EntityRevision.status == "confirmed")
        .where(Entity.is_rejected == False)
        .where(Entity.is_merged == False)  # NEW-MRG-M1
    )

    if filters.ui_category_id:
        base_query = base_query.where(
            EntityRevision.ui_category_id.in_([UUID(category_id) for category_id in filters.ui_category_id])
        )

    base_query = base_query.where(matches_parts(parts, in_entity))

    relevance_score = case(
        (equals(slug, phrase), 1.0),
        (any_term(lambda text: equals(text, phrase)), 0.95),
        (has_phrase(slug, phrase), 0.8),
        (any_term(lambda text: has_phrase(text, phrase)), 0.7),
        (matches_parts(parts, in_fields(slug)), 0.65),
        (any_term(lambda text: matches_parts(parts, in_fields(text))), 0.6),
        else_=0.5,
    )

    def map_row(row: tuple[Entity, EntityRevision, float | None]) -> EntitySearchResult:
        entity, revision, score = row
        return EntitySearchResult(
            id=entity.id,
            type="entity",
            title=revision.slug,
            slug=revision.slug,
            **build_snippet(revision.summary, filters.language),
            relevance_score=float(score) if score else 0.5,
            ui_category_id=revision.ui_category_id,
            summary=revision.summary,
        )

    return await execute_ranked_query(
        db,
        base_query=base_query,
        row_id=Entity.id,
        relevance_score=relevance_score,
        order_by=(relevance_score.desc(), Entity.created_at.desc(), Entity.id),
        limit=filters.limit,
        offset=filters.offset,
        map_row=map_row,
    )
