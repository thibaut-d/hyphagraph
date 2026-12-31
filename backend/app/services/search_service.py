"""Thin coordinator for unified search across entities, sources, and relations."""

from sqlalchemy import and_, case, false, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.schemas.search import (
    QueryEquivalent,
    SearchFilters,
    SearchResult,
    SearchSuggestion,
    SearchSuggestionRequest,
)
from app.services.search.common import fold, has_word_start, starts_with
from app.services.search.entity_search import search_entities
from app.services.search.equivalents import find_equivalents, query_parts
from app.services.search.relation_search import search_relations
from app.services.search.source_search import search_sources


class SearchService:
    """
    Service for unified search across entities, sources, and relations.

    Every query word is required, in any order, whatever the case, accents or hyphens.
    Sources and relations are also searched by the other recorded names of a concept
    that the query names in full.
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def search(
        self, filters: SearchFilters, equivalents: list[QueryEquivalent] | None = None
    ) -> tuple[list[SearchResult], int, int, int, int]:
        """
        Perform unified search across multiple tables.

        Args:
            filters: Search filters including query, types, pagination
            equivalents: Result of find_equivalents() when the caller already has it

        Returns:
            Tuple of (results, total_count, entity_count, source_count, relation_count)
        """
        results: list[SearchResult] = []
        entity_count = 0
        source_count = 0
        relation_count = 0

        if equivalents is None:
            equivalents = await self.find_equivalents(filters.query)
        parts = query_parts(filters.query, equivalents)

        # Determine which types to search
        search_types = filters.types or ["entity", "source", "relation"]

        # Search entities
        if "entity" in search_types:
            entity_results, entity_total = await search_entities(self.db, filters)
            results.extend(entity_results)
            entity_count = entity_total

        # Search sources
        if "source" in search_types:
            source_results, source_total = await search_sources(self.db, filters, parts)
            results.extend(source_results)
            source_count = source_total

        # Search relations
        if "relation" in search_types:
            relation_results, relation_total = await search_relations(self.db, filters, parts)
            results.extend(relation_results)
            relation_count = relation_total

        # Sort all results by relevance score (descending)
        results.sort(key=lambda r: r.relevance_score or 0, reverse=True)

        total_count = entity_count + source_count + relation_count

        return (
            results,
            total_count,
            entity_count,
            source_count,
            relation_count,
        )

    async def find_equivalents(self, query: str) -> list[QueryEquivalent]:
        return await find_equivalents(self.db, query)

    async def get_suggestions(
        self, request: SearchSuggestionRequest
    ) -> list[SearchSuggestion]:
        """
        Get autocomplete suggestions for search queries.

        Every typed word must start a word of the label. Labels that start with the
        whole query come first.

        Args:
            request: Suggestion request with partial query

        Returns:
            List of suggestions with labels and metadata
        """
        suggestions: list[SearchSuggestion] = []
        phrase = fold(request.query)

        def matches(column):
            words = phrase.split()
            return and_(*(has_word_start(column, word) for word in words)) if words else false()

        def starts_first(column):
            return case((starts_with(column, phrase), 0), else_=1)

        search_types = request.types or ["entity", "source", "relation"]

        # Get entity suggestions (from slugs and terms)
        if "entity" in search_types:
            # Get suggestions from entity slugs
            entity_stmt = (
                select(Entity.id, EntityRevision.slug, EntityRevision.ui_category_id)
                .join(EntityRevision, Entity.id == EntityRevision.entity_id)
                .where(EntityRevision.is_current == True, EntityRevision.status == "confirmed")
                .where(matches(EntityRevision.slug))
                .order_by(starts_first(EntityRevision.slug), EntityRevision.slug)
                .limit(request.limit)
            )

            result = await self.db.execute(entity_stmt)
            for entity_id, slug, category_id in result.all():
                suggestions.append(
                    SearchSuggestion(
                        id=entity_id,
                        type="entity",
                        label=slug,
                        secondary=None,  # Could add category label here
                    )
                )

            # Get suggestions from entity terms (if we haven't hit the limit)
            if len(suggestions) < request.limit:
                remaining = request.limit - len(suggestions)
                term_stmt = (
                    select(Entity.id, EntityTerm.term, EntityRevision.slug)
                    .join(Entity, EntityTerm.entity_id == Entity.id)
                    .join(EntityRevision, Entity.id == EntityRevision.entity_id)
                    .where(EntityRevision.is_current == True, EntityRevision.status == "confirmed")
                    .where(matches(EntityTerm.term))
                    .order_by(starts_first(EntityTerm.term), EntityTerm.term)
                    .limit(remaining)
                )

                result = await self.db.execute(term_stmt)
                for entity_id, term, slug in result.all():
                    suggestions.append(
                        SearchSuggestion(
                            id=entity_id,
                            type="entity",
                            label=term,
                            secondary=f"→ {slug}",  # Show which entity this term belongs to
                        )
                    )

        # Get source suggestions
        if "source" in search_types and len(suggestions) < request.limit:
            remaining = request.limit - len(suggestions)
            source_stmt = (
                select(
                    Source.id, SourceRevision.title, SourceRevision.kind, SourceRevision.year
                )
                .join(SourceRevision, Source.id == SourceRevision.source_id)
                .where(SourceRevision.is_current == True, SourceRevision.status == "confirmed")
                .where(matches(SourceRevision.title))
                .order_by(starts_first(SourceRevision.title), SourceRevision.year.desc().nullslast(), SourceRevision.title)
                .limit(remaining)
            )

            result = await self.db.execute(source_stmt)
            for source_id, title, kind, year in result.all():
                secondary = kind
                if year:
                    secondary = f"{kind} ({year})" if kind else str(year)
                suggestions.append(
                    SearchSuggestion(
                        id=source_id, type="source", label=title, secondary=secondary
                    )
                )

        if "relation" in search_types and len(suggestions) < request.limit:
            remaining = request.limit - len(suggestions)
            relation_stmt = (
                select(
                    Relation.id,
                    RelationRevision.kind,
                    RelationRevision.direction,
                    SourceRevision.title,
                )
                .join(RelationRevision, Relation.id == RelationRevision.relation_id)
                .join(Source, Relation.source_id == Source.id)
                .join(SourceRevision, Source.id == SourceRevision.source_id)
                .where(
                    RelationRevision.is_current == True,
                    RelationRevision.status == "confirmed",
                    SourceRevision.is_current == True,
                    SourceRevision.status == "confirmed",
                    matches(RelationRevision.kind),
                )
                .order_by(RelationRevision.kind, SourceRevision.title)
                .limit(remaining)
            )

            result = await self.db.execute(relation_stmt)
            for relation_id, kind, direction, source_title in result.all():
                secondary_parts = [direction, source_title]
                suggestions.append(
                    SearchSuggestion(
                        id=relation_id,
                        type="relation",
                        label=kind or "relation",
                        secondary=" • ".join(part for part in secondary_parts if part),
                    )
                )

        return suggestions
