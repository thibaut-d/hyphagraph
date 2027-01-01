from sqlalchemy import String, case, cast, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql import ColumnElement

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
from .equivalents import find_equivalents, query_parts

_AUTHORS = json_text(SourceRevision.authors)


def source_matches(parts: list[QueryPart]) -> ColumnElement[bool]:
    return matches_parts(
        parts,
        in_fields(SourceRevision.title, SourceRevision.origin, _AUTHORS, cast(SourceRevision.year, String)),
    )


def source_relevance(query: str, parts: list[QueryPart]) -> ColumnElement[float]:
    phrase, title = fold(query), SourceRevision.title
    return case(
        (equals(title, phrase), 1.0),
        (has_phrase(title, phrase), 0.9),
        (matches_parts(parts, in_fields(title)), 0.8),
        (has_phrase(_AUTHORS, phrase), 0.7),
        else_=0.5,
    )


async def source_query_parts(db: AsyncSession, query: str | None) -> list[QueryPart]:
    """The words to find, with the other recorded names of the concepts they name."""
    return query_parts(query, await find_equivalents(db, query)) if query else []


async def search_sources(
    db: AsyncSession, filters: SearchFilters, parts: list[QueryPart]
) -> tuple[list[SourceSearchResult], int]:
    base_query = (
        select(Source, SourceRevision)
        .join(SourceRevision, Source.id == SourceRevision.source_id)
        .where(SourceRevision.is_current == True)
        .where(SourceRevision.status == "confirmed")
    )

    if filters.source_kind:
        base_query = base_query.where(SourceRevision.kind.in_(filters.source_kind))

    base_query = base_query.where(source_matches(parts))

    relevance_score = source_relevance(filters.query, parts)

    def map_row(row: tuple[Source, SourceRevision, float | None]) -> SourceSearchResult:
        source, revision, score = row
        return SourceSearchResult(
            id=source.id,
            type="source",
            title=revision.title,
            snippet=build_snippet(revision.summary),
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
