"""
Extraction must not recreate compound entities that graph consolidation split
(TODO-graph-consolidation.md, GC-4): "abdominal-pain" resolves to pain with the
qualifier location "abdominal" written on the relation, as the split did.

Two sources, both learned from the consolidation's own decisions:
- a slug that was split (entity_decompositions, not undone), following chains
  (chronic-postsurgical-pain -> postsurgical-pain -> pain);
- a slug "<modifier>-<existing entity>" whose modifier the consolidation split at
  least MIN_MODIFIER_SPLITS times with one same qualifier key and never kept as a
  subtype (is-a link). outcome_measure is never learned: pooling a measure into its
  concept already has its own rules (outcome_concepts.py).
Only used when the slug does not resolve to an existing entity: an entity that
exists (a kept subtype, a compound that was not split) always wins.
"""
from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.models.entity import Entity
from app.models.entity_decomposition import EntityDecomposition
from app.models.entity_revision import EntityRevision
from app.models.entity_subsumption import EntitySubsumption
from app.services.inference.claims import subgroup_scope_key

MIN_MODIFIER_SPLITS = 2
_MAX_CHAIN = 5


@dataclass(frozen=True)
class CompoundResolution:
    entity_id: UUID
    qualifiers: tuple[tuple[str, str], ...]  # (qualifier key, value)
    via: str  # "decomposition" | "modifier"


def qualifier_scope_key(role_type: str, key: str) -> str:
    return key if key == "outcome_measure" else subgroup_scope_key(role_type, key)


def apply_qualifiers(scope: dict, role_type: str, qualifiers) -> None:
    """Write the compound's qualifiers for this role; never overwrite what extraction wrote."""
    for key, value in qualifiers:
        scope.setdefault(qualifier_scope_key(role_type, key), value)


async def _active_entity_by_slug(db: AsyncSession, slug: str) -> UUID | None:
    return (
        await db.execute(
            select(EntityRevision.entity_id)
            .join(Entity, Entity.id == EntityRevision.entity_id)
            .where(
                EntityRevision.slug == slug,
                EntityRevision.is_current.is_(True),
                Entity.is_merged.is_(False),
                Entity.is_rejected.is_(False),
            )
            .limit(1)
        )
    ).scalar_one_or_none()


async def _resolve_decomposed(db: AsyncSession, slug: str) -> CompoundResolution | None:
    qualifiers: list[tuple[str, str]] = []
    current = slug
    for _ in range(_MAX_CHAIN):
        record = (
            await db.execute(
                select(EntityDecomposition)
                .where(EntityDecomposition.source_slug == current, EntityDecomposition.undone_at.is_(None))
                .order_by(EntityDecomposition.created_at.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if record is None:
            return None
        qualifiers.append((record.qualifier_key, record.qualifier_value))
        target = await _active_entity_by_slug(db, record.target_slug)
        if target:
            return CompoundResolution(target, tuple(qualifiers), "decomposition")
        current = record.target_slug  # the head was split too
    return None


async def learned_modifiers(db: AsyncSession) -> dict[str, tuple[str, str]]:
    """{modifier slug: (qualifier key, value)} usable on new compounds (see module doc)."""
    split_keys: dict[str, defaultdict] = defaultdict(lambda: defaultdict(int))
    values: dict[str, str] = {}
    rows = await db.execute(
        select(EntityDecomposition.source_slug, EntityDecomposition.target_slug,
               EntityDecomposition.qualifier_key, EntityDecomposition.qualifier_value)
        .where(EntityDecomposition.undone_at.is_(None), EntityDecomposition.qualifier_key != "outcome_measure")
    )
    for source, target, key, value in rows.all():
        if source.endswith("-" + target):
            modifier = source[: -len(target) - 1]
            split_keys[modifier][key] += 1
            values.setdefault(modifier, value)

    child, parent = aliased(EntityRevision), aliased(EntityRevision)
    kept = set()
    rows = await db.execute(
        select(child.slug, parent.slug)
        .select_from(EntitySubsumption)
        .join(child, (child.entity_id == EntitySubsumption.child_entity_id) & child.is_current.is_(True))
        .join(parent, (parent.entity_id == EntitySubsumption.parent_entity_id) & parent.is_current.is_(True))
        .where(EntitySubsumption.is_active.is_(True))
    )
    for child_slug, parent_slug in rows.all():
        if child_slug.endswith("-" + parent_slug):
            kept.add(child_slug[: -len(parent_slug) - 1])

    learned = {}
    for modifier, keys in split_keys.items():
        if modifier in kept or len(keys) != 1:
            continue
        (key, count), = keys.items()
        if count >= MIN_MODIFIER_SPLITS:
            learned[modifier] = (key, values[modifier])
    return learned


async def resolve_compound(db: AsyncSession, slug: str) -> CompoundResolution | None:
    """Head entity + qualifiers for a compound slug, or None (in doubt: no change)."""
    resolution = await _resolve_decomposed(db, slug)
    if resolution:
        return resolution
    modifiers = await learned_modifiers(db)
    # longest modifier first: "middle-aged" before "aged"
    for modifier in sorted(modifiers, key=len, reverse=True):
        if slug.startswith(modifier + "-"):
            head = await _active_entity_by_slug(db, slug[len(modifier) + 1:])
            if head:
                return CompoundResolution(head, (modifiers[modifier],), "modifier")
    return None
