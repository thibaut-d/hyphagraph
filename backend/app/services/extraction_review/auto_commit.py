"""Auto-commit decision and execution helpers for extraction review."""

import logging

from sqlalchemy import inspect, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.staged_extraction import ExtractionStatus, ExtractionType, StagedExtraction
from app.schemas.staged_extraction import AutoCommitResponse
from app.services.entity_display_name_service import name_created_entities
from app.services.extraction_review.materialization import (
    materialize_entity,
    materialize_relation,
    resolve_entity_or_compound,
)
from app.services.extraction_validation_service import ValidationResult
from app.utils.datetime import utc_now_naive

logger = logging.getLogger(__name__)


def check_auto_commit_eligible(
    validation_result: ValidationResult,
    auto_commit_enabled: bool,
    auto_commit_threshold: float,
    require_no_flags: bool,
) -> bool:
    """Return True if the validation result meets the auto-commit criteria."""
    if not auto_commit_enabled:
        return False
    if validation_result.validation_score < auto_commit_threshold:
        return False
    if require_no_flags and len(validation_result.flags) > 0:
        return False
    return True


async def run_auto_commit(db: AsyncSession, auto_commit_threshold: float) -> AutoCommitResponse:
    """Auto-approve and materialize eligible relations, with the entities they need.

    Entities are created on demand: an eligible relation brings in the eligible staged
    entities of its own source for participants that do not exist yet. A relation whose
    participant is neither in the graph nor eligible stays pending. Entity items that no
    relation needs stay pending too, so the graph does not fill up with isolated concepts.
    Created entities are then named; `unnamed_entities` lists those that could not be.
    """
    result = await db.execute(
        select(StagedExtraction)
        .where(StagedExtraction.status == ExtractionStatus.PENDING)
        .where(StagedExtraction.auto_commit_eligible == True)  # noqa: E712
        .order_by(StagedExtraction.created_at.asc())
    )
    eligible = list(result.scalars().all())

    if not eligible:
        return AutoCommitResponse(
            status="success",
            auto_committed=0,
            message="No eligible extractions found",
        )

    entity_items = {
        (staged.source_id, (staged.extraction_data or {}).get("slug")): staged
        for staged in eligible
        if staged.extraction_type == ExtractionType.ENTITY
    }
    materialized_count = 0
    failed_count = 0
    blocked_count = 0

    for staged in eligible:
        # A failed item rolls the session back, which expires every loaded object; reload
        # before reading attributes (a lazy load here would raise MissingGreenlet).
        await _reload_if_expired(db, staged)
        if staged.extraction_type != ExtractionType.RELATION:
            continue
        slugs = [role.get("entity_slug") for role in (staged.extraction_data or {}).get("roles", [])]
        ready = True
        for slug in slugs:
            if await resolve_entity_or_compound(db, slug):
                continue
            entity_item = entity_items.get((staged.source_id, slug))
            if entity_item is not None:
                await _reload_if_expired(db, entity_item)
            if entity_item is None or entity_item.status != ExtractionStatus.PENDING:
                ready = False
                break
            if await _materialize_approved(db, entity_item):
                materialized_count += 1
            else:
                failed_count += 1
                ready = False
                break
        if not ready:
            blocked_count += 1
            continue
        # _materialize_approved handles all exceptions internally and never raises;
        # a False return means the extraction was left in PENDING (retryable).
        if await _materialize_approved(db, staged):
            materialized_count += 1
        else:
            failed_count += 1
            logger.warning("Failed to materialize auto-approved extraction %s", inspect(staged).identity)

    logger.info(
        "Auto-committed %d items from %d eligible (%d failed, %d relations waiting for a participant)",
        materialized_count,
        len(eligible),
        failed_count,
        blocked_count,
    )

    return AutoCommitResponse(
        status="success",
        auto_committed=materialized_count,
        failed=failed_count,
        total_eligible=len(eligible),
        unnamed_entities=await name_created_entities(db),
    )


async def _materialize_approved(db: AsyncSession, staged: StagedExtraction) -> bool:
    """Materialize a single auto-approved staged extraction. Returns True on success.

    Sets status=APPROVED and materializes in the same transaction so that a
    materialization failure leaves the extraction in PENDING (retryable) rather
    than stuck in APPROVED with no materialized ID.
    """
    await _reload_if_expired(db, staged)
    staged_id = staged.id
    try:
        staged.status = ExtractionStatus.APPROVED
        staged.auto_approved = True
        staged.reviewed_at = utc_now_naive()
        staged.review_notes = "Auto-approved by system (high validation score)"

        if staged.extraction_type == ExtractionType.ENTITY:
            entity_id = await materialize_entity(db, staged, llm_review_status="auto_verified")
            staged.materialized_entity_id = entity_id
            await db.commit()
            return True
        elif staged.extraction_type == ExtractionType.RELATION:
            relation_id = await materialize_relation(db, staged, llm_review_status="auto_verified")
            staged.materialized_relation_id = relation_id
            await db.commit()
            return True
        await db.rollback()
        return False
    except Exception as e:
        logger.error("Materialization failed for extraction %s: %s", staged_id, e, exc_info=True)
        await db.rollback()
        return False


async def _reload_if_expired(db: AsyncSession, staged: StagedExtraction) -> None:
    if inspect(staged).expired_attributes:
        await db.refresh(staged)
