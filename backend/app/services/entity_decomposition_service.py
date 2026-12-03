"""
Reversible split of a compound entity into its head plus a subgroup qualifier
(TODO-graph-consolidation.md, phase 2): "abdominal-pain" -> pain, with
scope["subgroup.<role>.location"] = "abdominal" on every current relation where
abdominal-pain played <role>.

The qualifier enters the claim identity on key roles (app/services/inference/claims.py),
so split findings stay a distinct claim. Everything needed to undo the split exactly is
recorded in EntityDecomposition. Conflicts refuse the whole split (in doubt, no change).
"""
from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity import Entity
from app.models.entity_decomposition import EntityDecomposition
from app.models.entity_revision import EntityRevision
from app.models.entity_subsumption import EntitySubsumption
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.services.compound_entities import QUALIFIER_KEYS
from app.services.entity_subsumption_service import EntitySubsumptionService
from app.services.inference.claims import subgroup_scope_key

# outcome_measure is pooled directly (GC-0d): it goes to the plain scope key read by
# normalize_outcomes.py, outside the claim identity, and never overwrites a value the
# extraction already wrote ("PSQI" is more precise than "quality").
POOLED_KEYS = frozenset({"outcome_measure"})
SUBGROUP_KEYS = frozenset(QUALIFIER_KEYS) - POOLED_KEYS


def _scope_key(role_type: str, qualifier_key: str) -> str:
    return qualifier_key if qualifier_key in POOLED_KEYS else subgroup_scope_key(role_type, qualifier_key)


class DecompositionConflict(Exception):
    """The split would lose or overwrite information; nothing was changed."""


@dataclass(frozen=True)
class UndoResult:
    roles_restored: int
    roles_skipped: int  # relation revised or role removed since the split


class EntityDecompositionService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def decompose(
        self,
        source_id: UUID,
        target_id: UUID,
        *,
        qualifier_key: str,
        qualifier_value: str,
        run_label: str | None = None,
        reason: str | None = None,
        user_id: UUID | None = None,
    ) -> EntityDecomposition:
        """Split source into target + qualifier. Does not commit; raises DecompositionConflict."""
        value = qualifier_value.strip().lower()
        if qualifier_key not in QUALIFIER_KEYS:
            raise DecompositionConflict(f"'{qualifier_key}' is not a known qualifier")
        if not value:
            raise DecompositionConflict("empty qualifier value")
        if source_id == target_id:
            raise DecompositionConflict("source and target are the same entity")
        source_rev = await self._current_revision(source_id)
        target_rev = await self._current_revision(target_id)

        rows = (
            await self.db.execute(
                select(RelationRoleRevision, RelationRevision)
                .join(RelationRevision, RelationRevision.id == RelationRoleRevision.relation_revision_id)
                .where(RelationRoleRevision.entity_id == source_id, RelationRevision.is_current.is_(True))
            )
        ).all()
        moved: list[dict] = []
        new_scopes: dict[UUID, tuple[RelationRevision, dict]] = {}
        for role, revision in rows:
            key: str | None = _scope_key(role.role_type, qualifier_key)
            head_in_role = (
                await self.db.execute(
                    select(RelationRoleRevision.id).where(
                        RelationRoleRevision.relation_revision_id == revision.id,
                        RelationRoleRevision.entity_id == target_id,
                        RelationRoleRevision.role_type == role.role_type,
                    )
                )
            ).first()
            if head_in_role:
                raise DecompositionConflict(
                    f"relation {revision.relation_id} already has {target_rev.slug} as {role.role_type}"
                )
            scope = dict(new_scopes.get(revision.id, (revision, revision.scope or {}))[1])
            if key in scope and qualifier_key in POOLED_KEYS:
                key = None  # keep the extraction's own measure
            elif key in scope:
                raise DecompositionConflict(f"relation {revision.relation_id} already has scope '{key}'")
            else:
                scope[key] = value
            new_scopes[revision.id] = (revision, scope)
            moved.append({
                "role_id": str(role.id),
                "relation_revision_id": str(revision.id),
                "role_type": role.role_type,
                "scope_key": key,
            })

        links_before = [
            {"id": str(link.id), "child": str(link.child_entity_id), "parent": str(link.parent_entity_id)}
            for link in (
                await self.db.execute(
                    select(EntitySubsumption).where(
                        EntitySubsumption.is_active.is_(True),
                        (EntitySubsumption.child_entity_id == source_id)
                        | (EntitySubsumption.parent_entity_id == source_id),
                    )
                )
            ).scalars()
        ]

        for revision, scope in new_scopes.values():
            revision.scope = scope
        if moved:
            await self.db.execute(
                update(RelationRoleRevision)
                .where(RelationRoleRevision.id.in_([UUID(m["role_id"]) for m in moved]))
                .values(entity_id=target_id)
            )
        await EntitySubsumptionService(self.db).repoint_after_merge(source_id, target_id, user_id=user_id)
        await self.db.execute(update(Entity).where(Entity.id == source_id).values(is_merged=True))
        source_rev.is_current = False

        record = EntityDecomposition(
            source_entity_id=source_id,
            target_entity_id=target_id,
            source_slug=source_rev.slug,
            target_slug=target_rev.slug,
            source_revision_id=source_rev.id,
            qualifier_key=qualifier_key,
            qualifier_value=value,
            moved_roles=moved,
            links_before=links_before,
            run_label=run_label,
            reason=reason,
            created_by_user_id=user_id,
        )
        self.db.add(record)
        await self.db.flush()
        return record

    async def undo(self, decomposition_id: UUID, *, note: str | None = None, user_id: UUID | None = None) -> UndoResult:
        """Put the compound back exactly where it was. Does not commit.

        Roles whose relation was revised since (no longer current, or no longer on the
        head) are left as they are and counted as skipped.
        """
        record = await self.db.get(EntityDecomposition, decomposition_id)
        if record is None or record.undone_at is not None:
            raise DecompositionConflict("no active decomposition with this id")
        slug_taken = (
            await self.db.execute(
                select(EntityRevision.id).where(
                    EntityRevision.slug == record.source_slug, EntityRevision.is_current.is_(True)
                )
            )
        ).first()
        if slug_taken:
            raise DecompositionConflict(f"slug '{record.source_slug}' was reused by another entity since the split")

        restored = skipped = 0
        for moved in record.moved_roles:
            role = await self.db.get(RelationRoleRevision, UUID(moved["role_id"]))
            revision = await self.db.get(RelationRevision, UUID(moved["relation_revision_id"]))
            if (
                role is None or revision is None or not revision.is_current
                or role.entity_id != record.target_entity_id or role.role_type != moved["role_type"]
            ):
                skipped += 1
                continue
            role.entity_id = record.source_entity_id
            scope = dict(revision.scope or {})
            if moved["scope_key"] and scope.get(moved["scope_key"]) == record.qualifier_value:
                scope.pop(moved["scope_key"])
            revision.scope = scope or None
            restored += 1

        for before in record.links_before:
            link = await self.db.get(EntitySubsumption, UUID(before["id"]))
            if link is None:
                continue
            link.child_entity_id = UUID(before["child"])
            link.parent_entity_id = UUID(before["parent"])
            link.is_active = True
            link.deactivated_at = link.deactivated_by_user_id = link.deactivation_reason = None

        await self.db.execute(update(Entity).where(Entity.id == record.source_entity_id).values(is_merged=False))
        source_rev = await self.db.get(EntityRevision, record.source_revision_id)
        source_rev.is_current = True

        record.undone_at = datetime.now(timezone.utc)
        record.undone_by_user_id = user_id
        record.undo_note = note
        await self.db.flush()
        return UndoResult(roles_restored=restored, roles_skipped=skipped)

    async def _current_revision(self, entity_id: UUID) -> EntityRevision:
        entity = await self.db.get(Entity, entity_id)
        if entity is None or entity.is_merged or entity.is_rejected:
            raise DecompositionConflict(f"entity {entity_id} does not exist or is no longer active")
        revision = (
            await self.db.execute(
                select(EntityRevision).where(EntityRevision.entity_id == entity_id, EntityRevision.is_current.is_(True))
            )
        ).scalar_one_or_none()
        if revision is None:
            raise DecompositionConflict(f"entity {entity_id} has no current revision")
        return revision
