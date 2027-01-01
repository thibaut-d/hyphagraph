from sqlalchemy import case, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.schemas.search import SearchFilters, SourceSearchResult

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


async def search_sources(
    db: AsyncSession, filters: SearchFilters, parts: list[QueryPart]
) -> tuple[list[SourceSearchResult], int]:
    phrase = fold(filters.query)
    title, origin, authors = (
        SourceRevision.title,
        SourceRevision.origin,
        json_text(SourceRevision.authors),
    )

    base_query = (
        select(Source, SourceRevision)
        .join(SourceRevision, Source.id == SourceRevision.source_id)
        .where(SourceRevision.is_current == True)
        .where(SourceRevision.status == "confirmed")
    )

    if filters.source_kind:
        base_query = base_query.where(SourceRevision.kind.in_(filters.source_kind))

    base_query = base_query.where(matches_parts(parts, in_fields(title, origin, authors)))

    relevance_score = case(
        (equals(title, phrase), 1.0),
        (has_phrase(title, phrase), 0.9),
        (matches_parts(parts, in_fields(title)), 0.8),
        (has_phrase(authors, phrase), 0.7),
        else_=0.5,
    )

    def map_row(row: tuple[Source, SourceRevision, float | None]) -> SourceSearchResult:
        source, revision, score = row
        return SourceSearchResult(
            id=source.id,
            type="source",
            title=revision.title,
            **build_snippet(revision.summary, filters.language),
            relevance_score=float(score) if score else 0.5,
            kind=revision.kind,
            year=revision.year,
            authors=revision.authors,
            trust_level=revision.trust_level,
        )

    return await execute_ranked_query(
        db,
        base_query=base_query,
        row_id=Source.id,
        relevance_score=relevance_score,
        order_by=(
            relevance_score.desc(),
            SourceRevision.year.desc().nullslast(),
            Source.created_at.desc(),
            Source.id,
        ),
        limit=filters.limit,
        offset=filters.offset,
        map_row=map_row,
    )
