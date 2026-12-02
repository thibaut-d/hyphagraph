"""
Service for managing staged extraction review workflow.

Handles:
- Staging extractions for human review
- Approving/rejecting staged extractions
- Materializing approved extractions into knowledge graph
- Auto-commit logic for high-confidence extractions
- Review statistics and querying
"""

import logging
from datetime import datetime, timezone
import re
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.llm.schemas import ExtractedEntity, ExtractedRelation, ExtractedRole
from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.staged_extraction import ExtractionStatus, ExtractionType, StagedExtraction
from app.schemas.staged_extraction import (
    AutoCommitResponse,
    BatchReviewResponse,
    StagedExtractionFilters,
    ReviewStats,
    MaterializationResult,
)
from app.services.extraction_canonicalizer import claim_key, claim_key_from_data
from app.services.extraction_validation_service import ValidationResult, validate_relation_structure
from app.services.extraction_review.auto_commit import check_auto_commit_eligible, run_auto_commit
from app.services.extraction_review.materialization import (
    materialize_entity,
    materialize_relation,
)
from app.services.extraction_review.queries import (
    apply_review_metadata,
    get_stats as get_review_stats,
    list_extractions as list_review_extractions,
    load_staged_extraction,
)
from app.services.extraction_review.staging import create_staged_extraction

logger = logging.getLogger(__name__)
_LEGACY_CLAIM_MIGRATION_FLAG = "legacy_claim_migrated"


def _normalize_legacy_claim_slug(value: str) -> str:
    normalized = re.sub(r"[^a-z0-9]+", "-", value.strip().lower())
    normalized = re.sub(r"-{2,}", "-", normalized).strip("-")
    if normalized and not normalized[0].isalpha():
        normalized = f"item-{normalized}"
    return normalized or "legacy-claim"


def _normalize_legacy_claim_evidence_strength(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    normalized = value.strip().lower()
    aliases = {
        "high": "strong",
        "medium": "moderate",
        "low": "weak",
    }
    normalized = aliases.get(normalized, normalized)
    if normalized in {"strong", "moderate", "weak", "anecdotal"}:
        return normalized
    return None


def _legacy_claim_relation_type(value: Any) -> str:
    if isinstance(value, str) and value.strip().lower() == "mechanism":
        return "mechanism"
    return "other"


def _legacy_claim_to_relation_payload(payload: dict[str, Any]) -> tuple[dict[str, Any], list[str]]:
    claim_text = payload.get("claim_text")
    text_span = payload.get("text_span") or claim_text or "Legacy migrated extraction"
    entities_involved = payload.get("entities_involved") or []
    normalized_entities = [
        _normalize_legacy_claim_slug(entity)
        for entity in entities_involved
        if isinstance(entity, str) and entity.strip()
    ]

    if not normalized_entities:
        normalized_entities = ["legacy-claim-subject"]

    roles = [{"entity_slug": normalized_entities[0], "role_type": "subject"}]
    for entity_slug in normalized_entities[1:]:
        roles.append({"entity_slug": entity_slug, "role_type": "participant"})
    if len(roles) == 1:
        roles.append({"entity_slug": normalized_entities[0], "role_type": "context"})

    evidence_context: dict[str, Any] = {"statement_kind": "finding"}
    evidence_strength = _normalize_legacy_claim_evidence_strength(payload.get("evidence_strength"))
    if evidence_strength:
        evidence_context["evidence_strength"] = evidence_strength
    if isinstance(claim_text, str) and claim_text.strip():
        evidence_context["assertion_text"] = claim_text.strip()

    relation_payload = {
        "relation_type": _legacy_claim_relation_type(payload.get("claim_type")),
        "roles": roles,
        "confidence": payload.get("confidence") or "medium",
        "text_span": text_span,
        "notes": claim_text.strip() if isinstance(claim_text, str) and claim_text.strip() else None,
        "evidence_context": evidence_context,
    }

    flags = [_LEGACY_CLAIM_MIGRATION_FLAG]
    if len(normalized_entities) < 2:
        flags.append("legacy_claim_single_entity")
    return relation_payload, flags


class ExtractionReviewService:
    """
    Service for managing the human-in-the-loop review workflow.

    Key features:
    - Optional staging: high-confidence extractions can auto-commit
    - Batch review operations
    - Materialization of approved extractions
    - Review statistics and reporting
    """

    def __init__(
        self,
        db: AsyncSession,
        auto_commit_enabled: bool = True,
        auto_commit_threshold: float = 0.9,
        require_no_flags_for_auto_commit: bool = True,
    ):
        self.db = db
        self.auto_commit_enabled = auto_commit_enabled
        self.auto_commit_threshold = auto_commit_threshold
        self.require_no_flags_for_auto_commit = require_no_flags_for_auto_commit

    # =========================================================================
    # Staging Operations
    # =========================================================================

    async def stage_extraction(
        self,
        extraction_type: ExtractionType,
        extraction_data: ExtractedEntity | ExtractedRelation,
        source_id: UUID,
        validation_result: ValidationResult,
        llm_model: str | None = None,
        llm_provider: str | None = None,
        auto_materialize: bool = True,
        commit: bool = True,
    ) -> tuple[StagedExtraction, UUID | None]:
        """
        Create extraction metadata and optionally materialize.

        High-confidence extractions get status=auto_verified; others get status=pending.
        Both are materialized immediately by default.
        """
        is_high_confidence = check_auto_commit_eligible(
            validation_result,
            self.auto_commit_enabled,
            self.auto_commit_threshold,
            self.require_no_flags_for_auto_commit,
        )
        threshold = self.auto_commit_threshold if self.auto_commit_enabled else None
        return await create_staged_extraction(
            db=self.db,
            extraction_type=extraction_type,
            extraction_data=extraction_data,
            source_id=source_id,
            validation_result=validation_result,
            llm_model=llm_model,
            llm_provider=llm_provider,
            is_high_confidence=is_high_confidence,
            auto_commit_threshold=threshold,
            auto_materialize=auto_materialize,
            commit=commit,
        )

    async def stage_batch(
        self,
        entities: list[tuple[ExtractedEntity, ValidationResult]],
        relations: list[tuple[ExtractedRelation, ValidationResult]],
        source_id: UUID,
        llm_model: str | None = None,
        llm_provider: str | None = None,
        auto_materialize: bool = True,
        commit: bool = True,
    ) -> list[StagedExtraction]:
        """Stage a batch of extractions.

        When auto_materialize=False, items are staged for the review queue but not
        yet written to the knowledge graph. The caller is responsible for
        materialising them (e.g. via save_extraction_to_graph) and then calling
        reconcile_staged_extractions to link the resulting IDs back.
        """
        staged_extractions = []
        known_entities, known_claims = await self._already_staged_keys(source_id)
        skipped = 0

        for entity, validation_result in entities:
            if entity.slug in known_entities:
                skipped += 1
                continue
            known_entities.add(entity.slug)
            staged, _ = await self.stage_extraction(
                ExtractionType.ENTITY, entity, source_id, validation_result,
                llm_model, llm_provider, auto_materialize=auto_materialize,
                commit=commit,
            )
            staged_extractions.append(staged)

        for relation, validation_result in relations:
            key = claim_key(relation)
            if key in known_claims:
                skipped += 1
                continue
            known_claims.add(key)
            staged, _ = await self.stage_extraction(
                ExtractionType.RELATION, relation, source_id, validation_result,
                llm_model, llm_provider, auto_materialize=auto_materialize,
                commit=commit,
            )
            staged_extractions.append(staged)

        logger.info(
            "Staged batch of %d extractions (%d entities, %d relations; %d already staged for this source)",
            len(staged_extractions), len(entities), len(relations), skipped,
        )
        return staged_extractions

    async def _already_staged_keys(self, source_id: UUID) -> tuple[set[str], set[tuple]]:
        """Entity slugs and relation claim keys already staged for this source (rejected
        items excluded), so re-extracting a source never stages the same claim twice."""
        result = await self.db.execute(
            select(StagedExtraction.extraction_type, StagedExtraction.extraction_data).where(
                StagedExtraction.source_id == source_id,
                StagedExtraction.status != ExtractionStatus.REJECTED,
            )
        )
        entity_slugs: set[str] = set()
        claims: set[tuple] = set()
        for extraction_type, data in result.all():
            data = data or {}
            if extraction_type == ExtractionType.ENTITY:
                if data.get("slug"):
                    entity_slugs.add(data["slug"])
            else:
                claims.add(claim_key_from_data(data))
        return entity_slugs, claims

    # =========================================================================
    # Review Operations
    # =========================================================================

    async def approve_extraction(
        self,
        extraction_id: UUID,
        reviewer_id: UUID,
        notes: str | None = None,
        auto_materialize: bool = True,
    ) -> MaterializationResult:
        """Approve a staged extraction and optionally materialize it."""
        staged = await load_staged_extraction(self.db, extraction_id)

        if not staged:
            return MaterializationResult(
                success=False,
                extraction_id=extraction_id,
                extraction_type="entity",
                error="Staged extraction not found",
            )

        reviewable = {ExtractionStatus.PENDING, ExtractionStatus.AUTO_VERIFIED}
        if staged.status not in reviewable:
            return MaterializationResult(
                success=False,
                extraction_id=extraction_id,
                extraction_type=staged.extraction_type.value,
                error=f"Extraction already {staged.status.value}",
            )

        # If already materialized, just update status and commit atomically
        if staged.materialized_entity_id or staged.materialized_relation_id:
            apply_review_metadata(staged, reviewer_id, notes, approved=True)
            await self._mark_materialized_revision_confirmed(
                staged=staged,
                reviewer_id=reviewer_id,
                confirmed_at=datetime.now(timezone.utc),
            )
            await self.db.commit()
            return MaterializationResult(
                success=True,
                extraction_id=extraction_id,
                extraction_type=staged.extraction_type.value,
                materialized_entity_id=staged.materialized_entity_id,
                materialized_relation_id=staged.materialized_relation_id,
            )

        if auto_materialize:
            # Keep status change and materialization in the same transaction so that
            # a materialization failure never leaves the extraction stuck in APPROVED.
            original_status = staged.status
            apply_review_metadata(staged, reviewer_id, notes, approved=True)
            result = await self.materialize_extraction(
                extraction_id,
                user_id=reviewer_id,
                llm_review_status="confirmed",
                confirmed_by_user_id=reviewer_id,
                confirmed_at=datetime.now(timezone.utc),
            )
            if not result.success:
                # materialize_extraction rolled back; undo the in-memory status change
                staged.status = original_status
                staged.reviewed_by = None
                staged.reviewed_at = None
                staged.review_notes = None
            return result

        apply_review_metadata(staged, reviewer_id, notes, approved=True)
        await self.db.commit()
        return MaterializationResult(
            success=True,
            extraction_id=extraction_id,
            extraction_type=staged.extraction_type.value,
        )

    async def reject_extraction(
        self, extraction_id: UUID, reviewer_id: UUID, notes: str | None = None
    ) -> bool:
        """Reject a staged extraction."""
        staged = await load_staged_extraction(self.db, extraction_id)

        reviewable = {ExtractionStatus.PENDING, ExtractionStatus.AUTO_VERIFIED}
        if not staged or staged.status not in reviewable:
            return False

        apply_review_metadata(staged, reviewer_id, notes, approved=False)

        # Soft-delete the materialized entity or relation so it is hidden from
        # listings, search, and export.  The record itself is preserved for audit.
        if staged.materialized_entity_id:
            entity = await self.db.get(Entity, staged.materialized_entity_id)
            if entity:
                entity.is_rejected = True
        elif staged.materialized_relation_id:
            relation = await self.db.get(Relation, staged.materialized_relation_id)
            if relation:
                relation.is_rejected = True

        await self.db.commit()
        logger.info("Rejected extraction %s", extraction_id)
        return True

    async def get_extraction(self, extraction_id: UUID) -> StagedExtraction | None:
        """Load a single staged extraction by ID."""
        return await load_staged_extraction(self.db, extraction_id)

    async def delete_extraction(self, extraction_id: UUID) -> bool:
        """Delete a staged extraction by ID."""
        staged = await load_staged_extraction(self.db, extraction_id)
        if not staged:
            return False

        await self.db.delete(staged)
        await self.db.commit()
        logger.info("Deleted staged extraction %s", extraction_id)
        return True

    async def batch_review(
        self,
        extraction_ids: list[UUID],
        decision: str,  # "approve" or "reject"
        reviewer_id: UUID,
        notes: str | None = None,
    ) -> BatchReviewResponse:
        """Review multiple extractions at once."""
        succeeded = 0
        failed = []
        materialized_entities = []
        materialized_relations = []

        for extraction_id in extraction_ids:
            try:
                if decision == "approve":
                    result = await self.approve_extraction(
                        extraction_id, reviewer_id, notes, auto_materialize=True
                    )
                    if result.success:
                        succeeded += 1
                        if result.materialized_entity_id:
                            materialized_entities.append(result.materialized_entity_id)
                        if result.materialized_relation_id:
                            materialized_relations.append(result.materialized_relation_id)
                    else:
                        failed.append(extraction_id)
                else:  # reject
                    success = await self.reject_extraction(extraction_id, reviewer_id, notes)
                    if success:
                        succeeded += 1
                    else:
                        failed.append(extraction_id)
            except Exception as e:
                logger.error("Failed to review extraction %s: %s", extraction_id, e, exc_info=True)
                failed.append(extraction_id)

        return BatchReviewResponse(
            total_requested=len(extraction_ids),
            succeeded=succeeded,
            failed=len(failed),
            failed_ids=failed,
            materialized_entities=materialized_entities,
            materialized_relations=materialized_relations,
        )

    # =========================================================================
    # Materialization
    # =========================================================================

    async def materialize_extraction(
        self,
        extraction_id: UUID,
        user_id: UUID | None = None,
        llm_review_status: str | None = None,
        confirmed_by_user_id: UUID | None = None,
        confirmed_at: datetime | None = None,
    ) -> MaterializationResult:
        """Materialize an approved extraction into the knowledge graph."""
        staged = await load_staged_extraction(self.db, extraction_id)

        if not staged:
            return MaterializationResult(
                success=False,
                extraction_id=extraction_id,
                extraction_type="entity",
                error="Staged extraction not found",
            )

        if staged.status != ExtractionStatus.APPROVED:
            return MaterializationResult(
                success=False,
                extraction_id=extraction_id,
                extraction_type=staged.extraction_type.value,
                error=f"Extraction not approved (status: {staged.status.value})",
            )

        extraction_type_value = staged.extraction_type.value
        effective_llm_review_status = llm_review_status or (
            "auto_verified" if staged.auto_approved else "confirmed"
        )
        effective_confirmed_by_user_id = confirmed_by_user_id
        effective_confirmed_at = confirmed_at
        if effective_llm_review_status == "confirmed":
            if effective_confirmed_by_user_id is None:
                effective_confirmed_by_user_id = staged.reviewed_by
            if effective_confirmed_at is None and staged.reviewed_at is not None:
                effective_confirmed_at = staged.reviewed_at.replace(tzinfo=timezone.utc)

        try:
            if staged.extraction_type == ExtractionType.ENTITY:
                entity_data = ExtractedEntity(**staged.extraction_data)
                existing_entity_id = await self._find_current_entity_id_by_slug(entity_data.slug)
                if existing_entity_id is not None:
                    staged.materialized_entity_id = existing_entity_id
                    await self.db.commit()
                    return MaterializationResult(
                        success=True,
                        extraction_id=extraction_id,
                        extraction_type="entity",
                        materialized_entity_id=existing_entity_id,
                    )

                entity_id = await materialize_entity(
                    self.db,
                    staged,
                    user_id=user_id,
                    llm_review_status=effective_llm_review_status,
                    confirmed_by_user_id=effective_confirmed_by_user_id,
                    confirmed_at=effective_confirmed_at,
                )
                staged.materialized_entity_id = entity_id
                await self.db.commit()
                return MaterializationResult(
                    success=True,
                    extraction_id=extraction_id,
                    extraction_type="entity",
                    materialized_entity_id=entity_id,
                )

            elif staged.extraction_type == ExtractionType.RELATION:
                relation_data = ExtractedRelation(**staged.extraction_data)
                await self._materialize_missing_relation_role_entities(
                    staged=staged,
                    relation_data=relation_data,
                    user_id=user_id,
                    llm_review_status=effective_llm_review_status,
                    confirmed_by_user_id=effective_confirmed_by_user_id,
                    confirmed_at=effective_confirmed_at,
                )
                relation_id = await materialize_relation(
                    self.db,
                    staged,
                    user_id=user_id,
                    llm_review_status=effective_llm_review_status,
                    confirmed_by_user_id=effective_confirmed_by_user_id,
                    confirmed_at=effective_confirmed_at,
                )
                staged.materialized_relation_id = relation_id
                await self.db.commit()
                return MaterializationResult(
                    success=True,
                    extraction_id=extraction_id,
                    extraction_type="relation",
                    materialized_relation_id=relation_id,
                )

            return MaterializationResult(
                success=False,
                extraction_id=extraction_id,
                extraction_type=extraction_type_value,
                error=f"Unsupported extraction type: {extraction_type_value}",
            )

        except Exception as e:
            logger.error("Failed to materialize extraction %s: %s", extraction_id, e, exc_info=True)
            await self.db.rollback()
            return MaterializationResult(
                success=False,
                extraction_id=extraction_id,
                extraction_type=extraction_type_value,
                error=str(e),
            )

    async def _materialize_missing_relation_role_entities(
        self,
        *,
        staged: StagedExtraction,
        relation_data: ExtractedRelation,
        user_id: UUID | None,
        llm_review_status: str,
        confirmed_by_user_id: UUID | None,
        confirmed_at: datetime | None,
    ) -> None:
        """
        Approve/materialize staged entity drafts required by an approved relation.

        Bulk extraction stages entities and relations together. If a reviewer approves
        a relation before approving its role entities, materialize the matching entity
        drafts from the same source first so the relation can resolve its role IDs.
        """
        role_slugs = list(dict.fromkeys(role.entity_slug for role in relation_data.roles))
        for slug in role_slugs:
            existing_entity_id = await self._find_current_entity_id_by_slug(slug)
            if existing_entity_id is not None:
                continue

            entity_staged = await self._find_reviewable_entity_staged_by_slug(
                source_id=staged.source_id,
                slug=slug,
            )
            if entity_staged is None:
                continue

            apply_review_metadata(entity_staged, user_id, "Approved with dependent relation", True)
            entity_id = await materialize_entity(
                self.db,
                entity_staged,
                user_id=user_id,
                llm_review_status=llm_review_status,
                confirmed_by_user_id=confirmed_by_user_id,
                confirmed_at=confirmed_at,
            )
            entity_staged.materialized_entity_id = entity_id

    async def _find_current_entity_id_by_slug(self, slug: str) -> UUID | None:
        result = await self.db.execute(
            select(EntityRevision.entity_id)
            .where(EntityRevision.slug == slug)
            .where(EntityRevision.is_current == True)  # noqa: E712
            .limit(1)
        )
        return result.scalar_one_or_none()

    async def _find_reviewable_entity_staged_by_slug(
        self,
        *,
        source_id: UUID,
        slug: str,
    ) -> StagedExtraction | None:
        result = await self.db.execute(
            select(StagedExtraction)
            .where(StagedExtraction.source_id == source_id)
            .where(StagedExtraction.extraction_type == ExtractionType.ENTITY)
            .where(StagedExtraction.status.in_([ExtractionStatus.PENDING, ExtractionStatus.AUTO_VERIFIED]))
            .where(StagedExtraction.materialized_entity_id.is_(None))
            .order_by(StagedExtraction.created_at.asc())
        )
        for candidate in result.scalars().all():
            if candidate.extraction_data.get("slug") == slug:
                return candidate
        return None

    # =========================================================================
    # Querying and Statistics
    # =========================================================================

    async def list_extractions(
        self, filters: StagedExtractionFilters
    ) -> tuple[list[StagedExtraction], int]:
        """List staged extractions with filtering and pagination."""
        await self._repair_legacy_claim_extractions(source_id=filters.source_id)
        await self._refresh_structural_validation_for_unreviewed_relations(
            source_id=filters.source_id,
            include_relations=filters.extraction_type in (None, ExtractionType.RELATION),
        )
        return await list_review_extractions(self.db, filters)

    async def get_stats(self) -> ReviewStats:
        """Get review statistics."""
        await self._repair_legacy_claim_extractions()
        await self._refresh_structural_validation_for_unreviewed_relations()
        return await get_review_stats(self.db)

    # =========================================================================
    # Auto-Commit
    # =========================================================================

    def _is_auto_commit_eligible(self, validation_result: ValidationResult) -> bool:
        return check_auto_commit_eligible(
            validation_result,
            self.auto_commit_enabled,
            self.auto_commit_threshold,
            self.require_no_flags_for_auto_commit,
        )

    async def _refresh_structural_validation_for_unreviewed_relations(
        self,
        *,
        source_id: UUID | None = None,
        include_relations: bool = True,
    ) -> None:
        if not include_relations:
            return

        stmt = select(StagedExtraction).where(
            StagedExtraction.extraction_type == ExtractionType.RELATION,
            StagedExtraction.status.in_([ExtractionStatus.PENDING, ExtractionStatus.AUTO_VERIFIED]),
        )
        if source_id is not None:
            stmt = stmt.where(StagedExtraction.source_id == source_id)

        result = await self.db.execute(stmt)
        staged_relations = list(result.scalars().all())
        changed = False

        for staged in staged_relations:
            structural_result = self._get_structural_validation_result(staged.extraction_data)
            if structural_result is None:
                continue

            merged_flags = list(dict.fromkeys([*(staged.validation_flags or []), *structural_result.flags]))
            next_status = (
                ExtractionStatus.PENDING
                if staged.status == ExtractionStatus.AUTO_VERIFIED
                else staged.status
            )

            if (
                staged.validation_score == structural_result.validation_score
                and staged.confidence_adjustment == structural_result.confidence_adjustment
                and staged.validation_flags == merged_flags
                and staged.auto_commit_eligible is False
                and staged.status == next_status
            ):
                continue

            staged.validation_score = structural_result.validation_score
            staged.confidence_adjustment = structural_result.confidence_adjustment
            staged.validation_flags = merged_flags
            staged.auto_commit_eligible = False
            staged.status = next_status
            changed = True

        if changed:
            await self.db.commit()

    async def _repair_legacy_claim_extractions(self, *, source_id: UUID | None = None) -> None:
        stmt = select(StagedExtraction).where(StagedExtraction.extraction_type == ExtractionType.CLAIM)
        if source_id is not None:
            stmt = stmt.where(StagedExtraction.source_id == source_id)

        result = await self.db.execute(stmt)
        staged_claims = list(result.scalars().all())
        if not staged_claims:
            return

        for staged in staged_claims:
            extraction_data = (
                staged.extraction_data if isinstance(staged.extraction_data, dict) else {}
            )
            relation_payload, migration_flags = _legacy_claim_to_relation_payload(extraction_data)
            existing_flags = [
                flag for flag in (staged.validation_flags or []) if isinstance(flag, str)
            ]
            staged.extraction_type = ExtractionType.RELATION
            staged.extraction_data = relation_payload
            staged.validation_flags = existing_flags + [
                flag for flag in migration_flags if flag not in existing_flags
            ]

        await self.db.commit()

    def _get_structural_validation_result(
        self,
        extraction_data: dict[str, object] | None,
    ) -> ValidationResult | None:
        if not isinstance(extraction_data, dict):
            return None

        relation_type = extraction_data.get("relation_type")
        roles_payload = extraction_data.get("roles")
        text_span = extraction_data.get("text_span")
        notes = extraction_data.get("notes")

        if not isinstance(relation_type, str) or not isinstance(roles_payload, list):
            return None

        roles: list[ExtractedRole] = []
        for role_payload in roles_payload:
            if not isinstance(role_payload, dict):
                continue
            entity_slug = role_payload.get("entity_slug")
            role_type = role_payload.get("role_type")
            if not isinstance(entity_slug, str) or not isinstance(role_type, str):
                continue
            roles.append(ExtractedRole.model_construct(entity_slug=entity_slug, role_type=role_type))

        relation = ExtractedRelation.model_construct(
            relation_type=relation_type,
            roles=roles,
            confidence="medium",
            text_span=text_span if isinstance(text_span, str) else "",
            notes=notes if isinstance(notes, str) else None,
            scope=None,
            evidence_context=None,
        )
        return validate_relation_structure(relation)

    async def auto_commit_eligible_extractions(self) -> AutoCommitResponse:
        """Automatically commit all eligible pending extractions."""
        if not self.auto_commit_enabled:
            return AutoCommitResponse(
                status="success",
                auto_committed=0,
                message="Auto-commit is disabled",
            )
        result = await run_auto_commit(self.db, self.auto_commit_threshold)
        if result.auto_committed:
            await self._name_new_entities()
        return result

    async def _name_new_entities(self) -> None:
        """Give newly created entities a display name per interface language. Best effort:
        a missing LLM or a failure leaves the slug as the fallback name."""
        from app.llm.client import get_prefill_llm_provider, is_llm_available
        from app.services.entity_display_name_service import fill_missing_display_names

        if not is_llm_available():
            return
        try:
            await fill_missing_display_names(self.db, get_prefill_llm_provider())
        except Exception:  # never fail the commit for a cosmetic name
            logger.exception("Display-name fill failed")
            await self.db.rollback()

    async def _mark_materialized_revision_confirmed(
        self,
        *,
        staged: StagedExtraction,
        reviewer_id: UUID,
        confirmed_at: datetime,
    ) -> None:
        if staged.materialized_entity_id:
            result = await self.db.execute(
                select(EntityRevision).where(
                    EntityRevision.entity_id == staged.materialized_entity_id,
                    EntityRevision.is_current == True,  # noqa: E712
                )
            )
            revision = result.scalar_one_or_none()
        elif staged.materialized_relation_id:
            result = await self.db.execute(
                select(RelationRevision).where(
                    RelationRevision.relation_id == staged.materialized_relation_id,
                    RelationRevision.is_current == True,  # noqa: E712
                )
            )
            revision = result.scalar_one_or_none()
        else:
            revision = None

        if revision is None:
            return

        revision.status = "confirmed"
        revision.llm_review_status = "confirmed"
        revision.confirmed_by_user_id = reviewer_id
        revision.confirmed_at = confirmed_at
