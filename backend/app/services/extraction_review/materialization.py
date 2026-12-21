import logging
from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.llm.schemas import ExtractedEntity, ExtractedRelation
from app.models.entity import Entity
from app.models.entity_merge_record import EntityMergeRecord
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.models.staged_extraction import StagedExtraction
from app.models.ui_category import UiCategory
from app.utils.confidence import CONFIDENCE_FLOAT
from app.utils.outcome_concepts import outcome_base_candidates
from app.services.extraction_review.compound_resolution import apply_qualifiers, resolve_compound
from app.utils.slug_number import number_variants
from app.utils.relation_context import build_relation_context_payload
from app.utils.relation_direction import canonicalize_finding_polarity
from app.utils.revision_helpers import create_new_revision

logger = logging.getLogger(__name__)

_GENERIC_DISEASE_SUFFIXES = ("-syndrome", "-disease", "-disorder")


def _relation_scope(relation_data: ExtractedRelation) -> dict[str, object] | None:
    evidence_context = (
        relation_data.evidence_context.model_dump(exclude_none=True)
        if relation_data.evidence_context
        else None
    )
    return build_relation_context_payload(
        scope=relation_data.scope,
        evidence_context=evidence_context,
    )


def _relation_direction(relation_data: ExtractedRelation) -> str | None:
    if not relation_data.evidence_context:
        return None
    return canonicalize_finding_polarity(relation_data.evidence_context.finding_polarity)


def _relation_notes(relation_data: ExtractedRelation) -> dict[str, str] | None:
    assertion_text = (
        relation_data.evidence_context.assertion_text
        if relation_data.evidence_context
        else None
    )
    note_text = relation_data.notes or assertion_text or relation_data.text_span
    if not note_text:
        return None
    return {"en": note_text}


def _without_nul(value):
    """Postgres text columns refuse NUL characters, which extraction output sometimes
    carries over from the source text (staging keeps them: the json type accepts them)."""
    if isinstance(value, str):
        return value.replace("\x00", "")
    if isinstance(value, dict):
        return {k: _without_nul(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_without_nul(v) for v in value]
    return value


async def resolve_entity_id(db: AsyncSession, slug: str) -> UUID | None:
    """Existing entity an extracted slug refers to, so extraction never duplicates the graph.

    Order: an active entity whose current slug matches; the target of a merge whose source
    had that slug (merged entities are not reused); an active entity with that exact term
    (synonym, case-insensitive, hyphens read as spaces).
    """
    active = (Entity.is_merged == False, Entity.is_rejected == False)  # noqa: E712
    entity_id = (
        await db.execute(
            select(EntityRevision.entity_id)
            .join(Entity, Entity.id == EntityRevision.entity_id)
            .where(EntityRevision.slug == slug, EntityRevision.is_current.is_(True), *active)
            .order_by(Entity.created_at)
            .limit(1)
        )
    ).scalar_one_or_none()
    if entity_id:
        return entity_id

    merged_into = (
        await db.execute(
            select(EntityMergeRecord.target_entity_id)
            .join(Entity, Entity.id == EntityMergeRecord.target_entity_id)
            .where(EntityMergeRecord.source_slug == slug, EntityMergeRecord.undone_at.is_(None), *active)
            .order_by(EntityMergeRecord.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if merged_into:
        return merged_into

    # "adverse-events" is "adverse-event" when that entity already exists.
    for variant in number_variants(slug):
        entity_id = (
            await db.execute(
                select(EntityRevision.entity_id)
                .join(Entity, Entity.id == EntityRevision.entity_id)
                .where(EntityRevision.slug == variant, EntityRevision.is_current.is_(True), *active)
                .order_by(Entity.created_at)
                .limit(1)
            )
        ).scalar_one_or_none()
        if entity_id:
            return entity_id

    # "ba-duan-jin" is "baduanjin", "post-herpetic-neuralgia" is "postherpetic-neuralgia".
    entity_id = (
        await db.execute(
            select(EntityRevision.entity_id)
            .join(Entity, Entity.id == EntityRevision.entity_id)
            .where(
                func.replace(EntityRevision.slug, "-", "") == slug.replace("-", ""),
                EntityRevision.is_current.is_(True),
                *active,
            )
            .order_by(Entity.created_at)
            .limit(1)
        )
    ).scalar_one_or_none()
    if entity_id:
        return entity_id

    term = slug.replace("-", " ").strip().lower()
    by_term = (
        await db.execute(
            select(EntityTerm.entity_id)
            .join(Entity, Entity.id == EntityTerm.entity_id)
            .where(func.lower(EntityTerm.term) == term, *active)
            .order_by(Entity.created_at)
            .limit(1)
        )
    ).scalar_one_or_none()
    if by_term:
        return by_term

    # "fibromyalgia-syndrome" is "fibromyalgia" when that entity already exists.
    for suffix in _GENERIC_DISEASE_SUFFIXES:
        # Substance use describes exposure. A use disorder is a distinct diagnosis.
        if suffix == "-disorder" and slug.endswith("-use-disorder"):
            continue
        if slug.endswith(suffix) and len(slug) > len(suffix):
            return await resolve_entity_id(db, slug[: -len(suffix)])

    # "pain-intensity" measures "pain" when that concept already exists.
    for candidate in reversed(outcome_base_candidates(slug)):  # most general existing concept
        entity_id = await resolve_entity_id(db, candidate)
        if entity_id:
            return entity_id
    return None


async def resolve_entity_or_compound(db: AsyncSession, slug: str) -> UUID | None:
    """resolve_entity_id, then a compound split by graph consolidation (its head)."""
    entity_id = await resolve_entity_id(db, slug)
    if entity_id:
        return entity_id
    compound = await resolve_compound(db, slug)
    return compound.entity_id if compound else None


async def _ui_category_for(db: AsyncSession, category: str | None) -> UUID | None:
    """Display category for an extracted category: disease -> diseases,
    biological_mechanism -> biological-mechanisms; "other" has none."""
    if not category or category == "other":
        return None
    slug = category.replace("_", "-") + "s"
    return (await db.execute(select(UiCategory.id).where(UiCategory.slug == slug))).scalar_one_or_none()


async def materialize_entity(
    db: AsyncSession,
    staged: StagedExtraction,
    user_id: UUID | None = None,
    llm_review_status: str = "pending_review",
    status: str = "confirmed",
    confirmed_by_user_id: UUID | None = None,
    confirmed_at: datetime | None = None,
) -> UUID:
    entity_data = ExtractedEntity(**_without_nul(staged.extraction_data))

    existing_id = await resolve_entity_or_compound(db, entity_data.slug)
    if existing_id:
        logger.info(
            "Staged entity %s (%s) linked to existing entity %s", staged.id, entity_data.slug, existing_id
        )
        return existing_id

    entity = Entity()
    db.add(entity)
    await db.flush()

    ui_category_id = await _ui_category_for(db, entity_data.category)

    await create_new_revision(
        db=db,
        revision_class=EntityRevision,
        parent_id_field="entity_id",
        parent_id=entity.id,
        revision_data={
            "slug": entity_data.slug,
            "ui_category_id": ui_category_id,
            "summary": {"en": entity_data.summary} if entity_data.summary else None,
            "status": status,
            "created_with_llm": staged.llm_model,
            "created_by_user_id": user_id,
            "llm_review_status": llm_review_status,
            "confirmed_by_user_id": confirmed_by_user_id,
            "confirmed_at": confirmed_at,
        },
        set_as_current=True,
    )

    logger.info("Materialized entity %s from staged extraction %s", entity.id, staged.id)
    return entity.id


async def materialize_relation(
    db: AsyncSession,
    staged: StagedExtraction,
    user_id: UUID | None = None,
    llm_review_status: str = "pending_review",
    status: str = "confirmed",
    confirmed_by_user_id: UUID | None = None,
    confirmed_at: datetime | None = None,
) -> UUID:
    relation_data = ExtractedRelation(**_without_nul(staged.extraction_data))

    relation = Relation(source_id=staged.source_id)
    db.add(relation)
    await db.flush()

    final_confidence = CONFIDENCE_FLOAT.get(relation_data.confidence, CONFIDENCE_FLOAT["medium"]) * staged.confidence_adjustment

    revision = await create_new_revision(
        db=db,
        revision_class=RelationRevision,
        parent_id_field="relation_id",
        parent_id=relation.id,
        revision_data={
            "kind": relation_data.relation_type,
            "direction": _relation_direction(relation_data),
            "confidence": final_confidence,
            "scope": _relation_scope(relation_data),
            "notes": _relation_notes(relation_data),
            "status": status,
            "created_with_llm": staged.llm_model,
            "created_by_user_id": user_id,
            "llm_review_status": llm_review_status,
            "confirmed_by_user_id": confirmed_by_user_id,
            "confirmed_at": confirmed_at,
        },
        set_as_current=True,
    )

    scope = dict(revision.scope or {})
    placed: set[tuple[UUID, str]] = set()
    for role_data in relation_data.roles:
        entity_id = await resolve_entity_id(db, role_data.entity_slug)
        compound = None if entity_id else await resolve_compound(db, role_data.entity_slug)
        if compound:
            entity_id = compound.entity_id
        if not entity_id:
            raise ValueError(
                f"Entity with slug '{role_data.entity_slug}' not found; "
                f"cannot materialize relation {relation.id}"
            )
        if (entity_id, role_data.role_type) in placed:
            continue  # "pain" and "abdominal-pain" in one role: keep one, add no qualifier
        placed.add((entity_id, role_data.role_type))
        if compound:
            apply_qualifiers(scope, role_data.role_type, compound.qualifiers)
            logger.info("Compound %s resolved to %s with %s", role_data.entity_slug, entity_id, compound.qualifiers)

        db.add(
            RelationRoleRevision(
                relation_revision_id=revision.id,
                entity_id=entity_id,
                role_type=role_data.role_type,
            )
        )

    if scope != (revision.scope or {}):
        revision.scope = scope
    await db.flush()
    logger.info("Materialized relation %s from staged extraction %s", relation.id, staged.id)
    return relation.id
