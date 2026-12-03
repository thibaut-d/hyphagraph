"""
Entity Merge Service - Detect and merge duplicate entities.

Provides:
- Automatic duplicate detection (similar slugs, terms)
- Entity merging (move relations, add terms, soft delete)
- Entity terms management for aliases
"""
import logging
import re
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete, select, update, func
from difflib import SequenceMatcher

from app.models.entity import Entity
from app.models.entity_merge_record import EntityMergeRecord
from app.models.entity_revision import EntityRevision
from app.models.entity_subsumption import EntitySubsumption
from app.models.entity_term import EntityTerm
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.schemas.entity_merge import (
    AutoMergeAction,
    EntityMergeCandidate,
    EntityMergeCandidateEntity,
    EntityMergeResult,
    StagedEntityMergeCandidate,
)
from app.services.entity_subsumption_service import EntitySubsumptionService

logger = logging.getLogger(__name__)


class MergeUndoConflict(Exception):
    """The merge cannot be undone safely; nothing was changed."""


@dataclass(frozen=True)
class MergeUndoResult:
    roles_restored: int
    roles_skipped: int  # relation revised or role removed since the merge


class EntityMergeService:
    """Service for detecting and merging duplicate entities."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def find_potential_duplicates(
        self,
        similarity_threshold: float = 0.8
    ) -> list[tuple[UUID, UUID, float]]:
        """
        Find pairs of entities that are likely duplicates.

        Uses:
        - Slug similarity (Levenshtein distance)
        - Term matching (check if one entity's slug matches another's terms)

        Returns:
            List of (entity_id_1, entity_id_2, similarity_score)
        """
        # Get all current entities
        stmt = select(Entity, EntityRevision).join(
            EntityRevision, Entity.id == EntityRevision.entity_id
        ).where(EntityRevision.is_current == True)

        result = await self.db.execute(stmt)
        entities = [(entity, revision) for entity, revision in result]

        duplicates = []

        # Compare each pair
        for i, (entity1, rev1) in enumerate(entities):
            for entity2, rev2 in entities[i + 1:]:
                # Calculate slug similarity
                similarity = SequenceMatcher(
                    None,
                    rev1.slug.lower(),
                    rev2.slug.lower()
                ).ratio()

                if similarity >= similarity_threshold:
                    duplicates.append((entity1.id, entity2.id, similarity))
                    logger.info(
                        f"Potential duplicate: {rev1.slug} vs {rev2.slug} "
                        f"(similarity: {similarity:.2f})"
                    )

        # Also check if one entity's slug matches another's terms
        stmt = select(EntityTerm)
        result = await self.db.execute(stmt)
        terms = result.scalars().all()

        for entity, revision in entities:
            for term in terms:
                if term.entity_id != entity.id:
                    # Check if this entity's slug matches another entity's term
                    if revision.slug.lower() == term.term.lower():
                        duplicates.append((entity.id, term.entity_id, 1.0))
                        logger.info(
                            f"Slug matches term: {revision.slug} = term of entity {term.entity_id}"
                        )

        return duplicates

    async def merge_entities(
        self,
        source_entity_id: UUID,
        target_entity_id: UUID,
        preserve_source_slug_as_term: bool = True,
        merged_by_user_id: UUID | None = None,
        *,
        run_label: str | None = None,
        reason: str | None = None,
    ) -> EntityMergeResult:
        """
        Merge source entity into target entity.

        Process:
        1. Move all relation_role_revisions from source to target
        2. Add source entity's slug as term to target entity
        3. Mark source entity as merged (soft delete)

        Args:
            source_entity_id: Entity to merge (will be disabled)
            target_entity_id: Entity to merge into (will receive relations)
            preserve_source_slug_as_term: Add source slug to target's terms

        Returns:
            Statistics about the merge

        Everything needed to undo it (undo_merge) is kept on the merge record.
        """
        # Guard: self-merge is invalid (DF-MRG-M1)
        if source_entity_id == target_entity_id:
            raise ValueError("Cannot merge entity with itself: source and target must be different entities")

        # Guard: check for circular merge — reject if either entity already appears
        # as a source in an existing merge record involving the other (DF-MRG-C1)
        circular_stmt = select(EntityMergeRecord).where(
            EntityMergeRecord.source_entity_id.in_([source_entity_id, target_entity_id]),
            EntityMergeRecord.target_entity_id.in_([source_entity_id, target_entity_id]),
            EntityMergeRecord.undone_at.is_(None),
        )
        circular_result = await self.db.execute(circular_stmt)
        if circular_result.scalar_one_or_none():
            raise ValueError(
                "Circular merge detected: one of these entities has already been merged into the other"
            )

        # Get source and target entities
        stmt = select(Entity, EntityRevision).join(
            EntityRevision, Entity.id == EntityRevision.entity_id
        ).where(
            EntityRevision.is_current == True,
            Entity.id.in_([source_entity_id, target_entity_id])
        )

        result = await self.db.execute(stmt)
        entities_map = {entity.id: (entity, revision) for entity, revision in result}

        if source_entity_id not in entities_map:
            raise ValueError(f"Source entity {source_entity_id} not found")
        if target_entity_id not in entities_map:
            raise ValueError(f"Target entity {target_entity_id} not found")

        _, source_revision = entities_map[source_entity_id]
        _, target_revision = entities_map[target_entity_id]

        logger.info(
            f"Merging entity '{source_revision.slug}' into '{target_revision.slug}'"
        )

        try:
            # Count current-revision roles before merge (for result reporting)
            stmt = select(func.count()).select_from(RelationRoleRevision).where(
                RelationRoleRevision.entity_id == source_entity_id
            ).join(
                RelationRevision,
                RelationRoleRevision.relation_revision_id == RelationRevision.id,
            ).where(RelationRevision.is_current == True)  # noqa: E712
            result = await self.db.execute(stmt)
            relations_count = result.scalar()

            # Deduplicate participant collisions before rewriting remaining rows.
            # If the target entity already occupies the same role in a current revision,
            # keep the canonical target row and delete the source duplicate.
            duplicate_rows_stmt = (
                select(
                    RelationRoleRevision.id,
                    RelationRoleRevision.relation_revision_id,
                    RelationRoleRevision.role_type,
                )
                .join(
                    RelationRevision,
                    RelationRoleRevision.relation_revision_id == RelationRevision.id,
                )
                .where(
                    RelationRevision.is_current == True,  # noqa: E712
                    RelationRoleRevision.entity_id == source_entity_id,
                )
            )
            duplicate_rows = (await self.db.execute(duplicate_rows_stmt)).all()

            duplicate_source_role_ids: list[UUID] = []
            for role_row_id, relation_revision_id, role_type in duplicate_rows:
                target_role_stmt = select(RelationRoleRevision.id).where(
                    RelationRoleRevision.relation_revision_id == relation_revision_id,
                    RelationRoleRevision.entity_id == target_entity_id,
                    RelationRoleRevision.role_type == role_type,
                )
                target_role_id = (await self.db.execute(target_role_stmt)).scalar_one_or_none()
                if target_role_id is not None:
                    duplicate_source_role_ids.append(role_row_id)

            removed_roles = []
            if duplicate_source_role_ids:
                for role in (
                    await self.db.execute(
                        select(RelationRoleRevision).where(RelationRoleRevision.id.in_(duplicate_source_role_ids))
                    )
                ).scalars():
                    removed_roles.append({
                        "id": str(role.id),
                        "relation_revision_id": str(role.relation_revision_id),
                        "role_type": role.role_type,
                        "weight": role.weight,
                        "coverage": role.coverage,
                        "disagreement": role.disagreement,
                        "confidence": role.confidence,
                    })
                await self.db.execute(
                    delete(RelationRoleRevision).where(
                        RelationRoleRevision.id.in_(duplicate_source_role_ids)
                    )
                )

            # Move roles from source to target — only in current revisions.
            # Historical revisions are immutable snapshots and must not be changed.
            current_revision_ids_stmt = (
                select(RelationRevision.id).where(RelationRevision.is_current == True)  # noqa: E712
            )
            moved_role_ids = [
                str(role_id)
                for role_id in (
                    await self.db.execute(
                        select(RelationRoleRevision.id).where(
                            RelationRoleRevision.entity_id == source_entity_id,
                            RelationRoleRevision.relation_revision_id.in_(current_revision_ids_stmt),
                        )
                    )
                ).scalars()
            ]
            await self.db.execute(
                update(RelationRoleRevision)
                .where(
                    RelationRoleRevision.entity_id == source_entity_id,
                    RelationRoleRevision.relation_revision_id.in_(current_revision_ids_stmt),
                )
                .values(entity_id=target_entity_id)
            )

            # Add source slug as term to target entity
            added_term_id = None
            if preserve_source_slug_as_term:
                # Check if term already exists
                stmt = select(EntityTerm).where(
                    EntityTerm.entity_id == target_entity_id,
                    EntityTerm.term == source_revision.slug
                )
                result = await self.db.execute(stmt)
                existing_term = result.scalar_one_or_none()

                if not existing_term:
                    term = EntityTerm(
                        entity_id=target_entity_id,
                        term=source_revision.slug,
                        language="en",
                        display_order=None
                    )
                    self.db.add(term)
                    await self.db.flush()
                    added_term_id = term.id

                    logger.info(f"Added term '{source_revision.slug}' to entity '{target_revision.slug}'")

            links_before = [
                {"id": str(link.id), "child": str(link.child_entity_id), "parent": str(link.parent_entity_id)}
                for link in (
                    await self.db.execute(
                        select(EntitySubsumption).where(
                            EntitySubsumption.is_active.is_(True),
                            (EntitySubsumption.child_entity_id == source_entity_id)
                            | (EntitySubsumption.parent_entity_id == source_entity_id),
                        )
                    )
                ).scalars()
            ]

            merge_record = EntityMergeRecord(
                source_entity_id=source_entity_id,
                target_entity_id=target_entity_id,
                merged_by_user_id=merged_by_user_id,
                source_slug=source_revision.slug,
                target_slug=target_revision.slug,
                source_revision_id=source_revision.id,
                moved_role_ids=moved_role_ids,
                removed_roles=removed_roles,
                added_term_id=added_term_id,
                links_before=links_before,
                run_label=run_label,
                reason=reason,
            )
            self.db.add(merge_record)

            # Keep the is-a hierarchy on the surviving entity (TODO-graph-consolidation.md).
            await EntitySubsumptionService(self.db).repoint_after_merge(
                source_entity_id, target_entity_id, user_id=merged_by_user_id
            )

            # Mark source entity as merged.
            # Set is_merged=True on the Entity row so list/search/export queries
            # can filter it out efficiently. Also deactivate all revisions so
            # canonical-predicate joins find no current revision. (NEW-MRG-M1)
            await self.db.execute(
                update(Entity)
                .where(Entity.id == source_entity_id)
                .values(is_merged=True)
            )
            await self.db.execute(
                update(EntityRevision)
                .where(EntityRevision.entity_id == source_entity_id)
                .values(is_current=False)
            )

            await self.db.commit()

        except Exception:
            await self.db.rollback()
            raise

        logger.info(
            f"Merge complete: {relations_count} relations moved, "
            f"source entity marked as merged"
        )

        return EntityMergeResult(
            source_slug=source_revision.slug,
            target_slug=target_revision.slug,
            relations_moved=relations_count or 0,
            term_added=preserve_source_slug_as_term,
            merge_recorded=True,
        )

    async def undo_merge(
        self, merge_record_id: UUID, *, note: str | None = None, user_id: UUID | None = None
    ) -> MergeUndoResult:
        """Put the merged entity back exactly where it was. Does not commit.

        Roles whose relation was revised since (no longer current, or no longer on the
        target) are left as they are and counted as skipped. Refused for merges recorded
        before migration 034, when the target was merged or split since (undo that first),
        or when the source slug was reused.
        """
        record = await self.db.get(EntityMergeRecord, merge_record_id)
        if record is None or record.undone_at is not None:
            raise MergeUndoConflict("no active merge with this id")
        if record.source_revision_id is None or record.moved_role_ids is None:
            raise MergeUndoConflict("merge recorded before undo data was kept (migration 034)")
        target = await self.db.get(Entity, record.target_entity_id)
        if target is None or target.is_merged:
            raise MergeUndoConflict(f"target '{record.target_slug}' was merged or split since; undo that first")
        slug_taken = (
            await self.db.execute(
                select(EntityRevision.id).where(
                    EntityRevision.slug == record.source_slug, EntityRevision.is_current.is_(True)
                )
            )
        ).first()
        if slug_taken:
            raise MergeUndoConflict(f"slug '{record.source_slug}' was reused by another entity since the merge")

        restored = skipped = 0
        for role_id in record.moved_role_ids:
            role = await self.db.get(RelationRoleRevision, UUID(role_id))
            revision = await self.db.get(RelationRevision, role.relation_revision_id) if role else None
            if role is None or revision is None or not revision.is_current or role.entity_id != record.target_entity_id:
                skipped += 1
                continue
            role.entity_id = record.source_entity_id
            restored += 1
        for removed in record.removed_roles or []:
            revision = await self.db.get(RelationRevision, UUID(removed["relation_revision_id"]))
            if revision is None or not revision.is_current or await self.db.get(RelationRoleRevision, UUID(removed["id"])):
                skipped += 1
                continue
            self.db.add(RelationRoleRevision(
                id=UUID(removed["id"]),
                relation_revision_id=revision.id,
                entity_id=record.source_entity_id,
                role_type=removed["role_type"],
                weight=removed.get("weight"),
                coverage=removed.get("coverage"),
                disagreement=removed.get("disagreement"),
                confidence=removed.get("confidence"),
            ))
            restored += 1

        if record.added_term_id:
            await self.db.execute(delete(EntityTerm).where(EntityTerm.id == record.added_term_id))
        for before in record.links_before or []:
            link = await self.db.get(EntitySubsumption, UUID(before["id"]))
            if link is None:
                continue
            link.child_entity_id = UUID(before["child"])
            link.parent_entity_id = UUID(before["parent"])
            link.is_active = True
            link.deactivated_at = link.deactivated_by_user_id = link.deactivation_reason = None

        await self.db.execute(update(Entity).where(Entity.id == record.source_entity_id).values(is_merged=False))
        source_revision = await self.db.get(EntityRevision, record.source_revision_id)
        source_revision.is_current = True

        record.undone_at = datetime.now(timezone.utc)
        record.undone_by_user_id = user_id
        record.undo_note = note
        await self.db.flush()
        return MergeUndoResult(roles_restored=restored, roles_skipped=skipped)

    async def auto_merge_obvious_duplicates(
        self,
        dry_run: bool = True
    ) -> list[AutoMergeAction]:
        """
        Automatically merge obvious duplicates.

        Obvious duplicates:
        - Same slug with suffix (fibromyalgia vs fibromyalgia-syndrome)
        - >90% similarity
        - One is subset of the other

        Args:
            dry_run: If True, only report duplicates without merging

        Returns:
            List of merge actions (performed or suggested)
        """
        duplicates = await self.find_potential_duplicates(similarity_threshold=0.9)
        merge_actions: list[AutoMergeAction] = []

        for source_id, target_id, similarity in duplicates:
            # Get slugs
            stmt = select(EntityRevision).where(
                EntityRevision.entity_id.in_([source_id, target_id]),
                EntityRevision.is_current == True
            )
            result = await self.db.execute(stmt)
            revisions = {rev.entity_id: rev for rev in result.scalars()}

            source_rev = revisions.get(source_id)
            target_rev = revisions.get(target_id)

            if not source_rev or not target_rev:
                continue

            # Determine which to keep (prefer shorter, simpler slug)
            if len(source_rev.slug) > len(target_rev.slug):
                # Keep target (shorter slug)
                action = AutoMergeAction(
                    source_slug=source_rev.slug,
                    target_slug=target_rev.slug,
                    similarity=similarity,
                    action="merge",
                )
            else:
                # Keep source (shorter slug)
                action = AutoMergeAction(
                    source_slug=target_rev.slug,
                    target_slug=source_rev.slug,
                    similarity=similarity,
                    action="merge",
                )

            if not dry_run:
                # Perform merge
                if len(source_rev.slug) > len(target_rev.slug):
                    result = await self.merge_entities(source_id, target_id)
                else:
                    result = await self.merge_entities(target_id, source_id)

                action.result = result

            merge_actions.append(action)

        logger.info(
            f"Auto-merge: {len(merge_actions)} duplicate pairs found"
            + (" (dry run)" if dry_run else " (merged)")
        )

        return merge_actions

    async def list_merge_candidates(
        self,
        similarity_threshold: float = 0.86,
        limit: int = 50,
    ) -> list[EntityMergeCandidate]:
        """
        Return deterministic entity-merge candidates for admin review.

        This is intentionally a dry-run read model. It proposes likely duplicate
        nodes, but never mutates graph state or treats the suggestion as authoritative.
        """
        rows = await self.db.execute(
            select(Entity, EntityRevision)
            .join(EntityRevision, Entity.id == EntityRevision.entity_id)
            .where(
                EntityRevision.is_current == True,  # noqa: E712
                Entity.is_merged == False,  # noqa: E712
                Entity.is_rejected == False,  # noqa: E712
            )
        )
        entities = [(entity, revision) for entity, revision in rows]
        if len(entities) < 2:
            return []

        entity_ids = {entity.id for entity, _ in entities}
        terms_by_entity = await self._load_terms_by_entity(entity_ids)
        neighborhoods, source_sets = await self._load_relation_context_by_entity(entity_ids)

        candidates: list[EntityMergeCandidate] = []
        for i, (first_entity, first_revision) in enumerate(entities):
            for second_entity, second_revision in entities[i + 1:]:
                first_terms = terms_by_entity.get(first_entity.id, set())
                second_terms = terms_by_entity.get(second_entity.id, set())
                first_slug = self._normalize_match_text(first_revision.slug)
                second_slug = self._normalize_match_text(second_revision.slug)
                slug_similarity = SequenceMatcher(None, first_slug, second_slug).ratio()
                contains_slug = first_slug in second_slug or second_slug in first_slug
                exact_name_overlap = bool(
                    {first_slug, *first_terms} & {second_slug, *second_terms}
                )
                if (
                    not exact_name_overlap
                    and not contains_slug
                    and slug_similarity < 0.55
                ):
                    continue

                score, reason, factors = self._score_merge_candidate(
                    first_revision,
                    second_revision,
                    first_terms,
                    second_terms,
                    neighborhoods.get(first_entity.id, set()),
                    neighborhoods.get(second_entity.id, set()),
                    source_sets.get(first_entity.id, set()),
                    source_sets.get(second_entity.id, set()),
                    similarity_threshold=similarity_threshold,
                )
                if score < similarity_threshold:
                    continue

                if len(first_revision.slug) > len(second_revision.slug):
                    source_id = first_entity.id
                    source_revision = first_revision
                    target_id = second_entity.id
                    target_revision = second_revision
                else:
                    source_id = second_entity.id
                    source_revision = second_revision
                    target_id = first_entity.id
                    target_revision = first_revision

                candidates.append(
                    EntityMergeCandidate(
                        source=EntityMergeCandidateEntity(
                            id=source_id,
                            slug=source_revision.slug,
                            summary=source_revision.summary,
                        ),
                        target=EntityMergeCandidateEntity(
                            id=target_id,
                            slug=target_revision.slug,
                            summary=target_revision.summary,
                        ),
                        similarity=round(score, 4),
                        reason=reason,
                        score_factors={
                            **factors,
                            "source_slug_length": len(source_revision.slug),
                            "target_slug_length": len(target_revision.slug),
                        },
                    )
                )

        candidates.sort(key=lambda candidate: candidate.similarity, reverse=True)

        return candidates[:limit]

    async def list_staged_entity_merge_targets(
        self,
        *,
        slug: str,
        summary: str | None = None,
        similarity_threshold: float = 0.55,
        limit: int = 10,
    ) -> list[StagedEntityMergeCandidate]:
        """
        Return existing entity targets that may match one staged entity draft.

        This is a dry-run suggestion surface for review queue UX. The staged
        entity is not in the graph yet, so candidates only include existing
        targets. A reviewer must approve/materialize the staged extraction
        before merge_entities can move graph edges and record provenance.
        """
        normalized_slug = self._normalize_match_text(slug)
        if not normalized_slug:
            return []

        rows = await self.db.execute(
            select(Entity, EntityRevision)
            .join(EntityRevision, Entity.id == EntityRevision.entity_id)
            .where(
                EntityRevision.is_current == True,  # noqa: E712
                Entity.is_merged == False,  # noqa: E712
                Entity.is_rejected == False,  # noqa: E712
            )
        )
        entities = [(entity, revision) for entity, revision in rows]
        if not entities:
            return []

        terms_by_entity = await self._load_terms_by_entity({entity.id for entity, _ in entities})
        staged_summary = {"en": summary} if summary else None

        candidates: list[StagedEntityMergeCandidate] = []
        for entity, revision in entities:
            target_slug = self._normalize_match_text(revision.slug)
            slug_similarity = SequenceMatcher(None, normalized_slug, target_slug).ratio()
            target_terms = terms_by_entity.get(entity.id, set())
            term_similarity = max(
                (
                    SequenceMatcher(None, normalized_slug, target_term).ratio()
                    for target_term in target_terms
                ),
                default=0.0,
            )
            exact_term_match = normalized_slug in target_terms
            contains_slug = normalized_slug in target_slug or target_slug in normalized_slug
            summary_overlap = self._summary_token_overlap(staged_summary, revision.summary)

            score = max(slug_similarity, term_similarity)
            if exact_term_match:
                score = 1.0
            elif contains_slug:
                score += 0.03
            score += summary_overlap * 0.08
            score = min(score, 1.0)

            if score < similarity_threshold:
                continue

            reason = "Very similar entity slugs"
            if exact_term_match or term_similarity >= 0.99:
                reason = "Exact or alias-level term match"
            elif contains_slug:
                reason = "One slug contains the other"
            elif summary_overlap >= 0.5:
                reason = "Similar names with overlapping summaries"

            candidates.append(
                StagedEntityMergeCandidate(
                    target=EntityMergeCandidateEntity(
                        id=entity.id,
                        slug=revision.slug,
                        summary=revision.summary,
                    ),
                    similarity=round(score, 4),
                    reason=reason,
                    score_factors={
                        "slug_similarity": round(slug_similarity, 4),
                        "term_similarity": round(term_similarity, 4),
                        "contains_slug": contains_slug,
                        "summary_token_overlap": round(summary_overlap, 4),
                        "target_has_summary": bool(revision.summary),
                    },
                )
            )

        candidates.sort(key=lambda candidate: candidate.similarity, reverse=True)
        return candidates[:limit]

    async def _load_terms_by_entity(self, entity_ids: set[UUID]) -> dict[UUID, set[str]]:
        if not entity_ids:
            return {}

        result = await self.db.execute(
            select(EntityTerm).where(EntityTerm.entity_id.in_(entity_ids))
        )
        terms_by_entity: dict[UUID, set[str]] = defaultdict(set)
        for term in result.scalars():
            normalized = self._normalize_match_text(term.term)
            if normalized:
                terms_by_entity[term.entity_id].add(normalized)
        return terms_by_entity

    async def _load_relation_context_by_entity(
        self,
        entity_ids: set[UUID],
    ) -> tuple[dict[UUID, set[UUID]], dict[UUID, set[UUID]]]:
        if not entity_ids:
            return {}, {}

        result = await self.db.execute(
            select(
                Relation.id,
                Relation.source_id,
                RelationRoleRevision.entity_id,
            )
            .join(RelationRevision, Relation.id == RelationRevision.relation_id)
            .join(
                RelationRoleRevision,
                RelationRevision.id == RelationRoleRevision.relation_revision_id,
            )
            .where(
                RelationRevision.is_current == True,  # noqa: E712
                RelationRevision.status == "confirmed",
                Relation.is_rejected == False,  # noqa: E712
            )
        )

        relation_entities: dict[UUID, set[UUID]] = defaultdict(set)
        relation_sources: dict[UUID, UUID] = {}
        for relation_id, source_id, entity_id in result:
            relation_entities[relation_id].add(entity_id)
            relation_sources[relation_id] = source_id

        neighborhoods: dict[UUID, set[UUID]] = defaultdict(set)
        source_sets: dict[UUID, set[UUID]] = defaultdict(set)
        for relation_id, participants in relation_entities.items():
            source_id = relation_sources[relation_id]
            for entity_id in participants & entity_ids:
                neighborhoods[entity_id].update(participants - {entity_id})
                source_sets[entity_id].add(source_id)

        return neighborhoods, source_sets

    def _score_merge_candidate(
        self,
        first_revision: EntityRevision,
        second_revision: EntityRevision,
        first_terms: set[str],
        second_terms: set[str],
        first_neighbors: set[UUID],
        second_neighbors: set[UUID],
        first_sources: set[UUID],
        second_sources: set[UUID],
        similarity_threshold: float = 0.86,
    ) -> tuple[float, str, dict[str, float | str | bool]]:
        first_slug = self._normalize_match_text(first_revision.slug)
        second_slug = self._normalize_match_text(second_revision.slug)
        slug_similarity = SequenceMatcher(None, first_slug, second_slug).ratio()
        contains_slug = first_slug in second_slug or second_slug in first_slug

        first_names = {first_slug, *first_terms}
        second_names = {second_slug, *second_terms}
        exact_term_overlap = bool(first_names & second_names)
        summary_overlap = self._summary_token_overlap(
            first_revision.summary,
            second_revision.summary,
        )
        shared_neighbor_count = len(first_neighbors & second_neighbors)
        shared_source_count = len(first_sources & second_sources)
        shared_neighbor_score = min(shared_neighbor_count / 3, 1.0)
        shared_source_score = min(shared_source_count / 3, 1.0)
        same_category = (
            first_revision.ui_category_id is not None
            and first_revision.ui_category_id == second_revision.ui_category_id
        )

        possible_bonus = 0.0
        if contains_slug:
            possible_bonus += 0.03
        if same_category:
            possible_bonus += 0.03
        possible_bonus += summary_overlap * 0.08
        possible_bonus += shared_neighbor_score * 0.08
        possible_bonus += shared_source_score * 0.06

        term_similarity = 1.0 if exact_term_overlap else 0.0
        should_run_fuzzy_term_scan = (
            not exact_term_overlap
            and (
                slug_similarity + possible_bonus >= similarity_threshold
                or slug_similarity >= 0.5
                or contains_slug
                or shared_neighbor_count > 0
                or shared_source_count > 0
                or summary_overlap >= 0.25
            )
        )
        if should_run_fuzzy_term_scan:
            term_similarity = self._best_name_similarity(first_names, second_names)

        score = max(slug_similarity, term_similarity)
        if contains_slug:
            score += 0.03
        if same_category:
            score += 0.03
        score += summary_overlap * 0.08
        score += shared_neighbor_score * 0.08
        score += shared_source_score * 0.06
        score = min(score, 1.0)

        reason = "Very similar entity slugs"
        if exact_term_overlap or term_similarity >= 0.99:
            reason = "Exact or alias-level term match"
        elif contains_slug:
            reason = "One slug contains the other"
        elif shared_neighbor_count and shared_source_count:
            reason = "Similar names with shared relation neighborhoods and sources"
        elif summary_overlap >= 0.5:
            reason = "Similar names with overlapping summaries"

        return (
            score,
            reason,
            {
                "slug_similarity": round(slug_similarity, 4),
                "term_similarity": round(term_similarity, 4),
                "contains_slug": contains_slug,
                "same_ui_category": same_category,
                "summary_token_overlap": round(summary_overlap, 4),
                "shared_relation_neighbors": shared_neighbor_count,
                "shared_sources": shared_source_count,
                "both_have_summary": bool(first_revision.summary and second_revision.summary),
            },
        )

    def _summary_token_overlap(
        self,
        first_summary: dict[str, str] | None,
        second_summary: dict[str, str] | None,
    ) -> float:
        first_tokens = self._summary_tokens(first_summary)
        second_tokens = self._summary_tokens(second_summary)
        if not first_tokens or not second_tokens:
            return 0.0
        return len(first_tokens & second_tokens) / len(first_tokens | second_tokens)

    def _summary_tokens(self, summary: dict[str, str] | None) -> set[str]:
        if not summary:
            return set()
        text = " ".join(value for value in summary.values() if value)
        return {
            token
            for token in re.findall(r"[a-z0-9]+", text.lower())
            if len(token) > 2
        }

    def _normalize_match_text(self, value: str) -> str:
        return re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()

    def _best_name_similarity(self, first_names: set[str], second_names: set[str]) -> float:
        best = 0.0
        for first_name in first_names:
            for second_name in second_names:
                # Cheap upper bound for SequenceMatcher ratio.
                max_possible = (2 * min(len(first_name), len(second_name))) / (
                    len(first_name) + len(second_name)
                )
                if max_possible <= best:
                    continue
                best = max(best, SequenceMatcher(None, first_name, second_name).ratio())
        return best
