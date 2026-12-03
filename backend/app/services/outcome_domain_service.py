"""
Outcome entities linked to the outcome domain grid (TODO-outcome-domains.md, DOM-1).

Rules, so a domain reading never counts a finding in the wrong place:
- an entity counts in at most one domain ("aspect" or "instrument"); a subdomain
  (depression) also counts in its parent (emotional_function);
- a composite ("covers") covers two or more domains and counts in none of them;
- an entity is either counted or a composite, never both.
Links are deactivated, never deleted. Writes do not commit.
"""
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity import Entity
from app.models.entity_outcome_domain import EntityOutcomeDomain

GRID_FILE = Path(__file__).resolve().parents[2] / "data" / "outcome_domains.json"
COUNTED = frozenset({"aspect", "instrument"})
LINK_TYPES = COUNTED | {"covers"}
ORIGINS = frozenset({"classification", "manual"})


class OutcomeDomainConflict(Exception):
    """The link would break the grid rules; nothing was changed."""


@dataclass(frozen=True)
class Domain:
    key: str
    labels: dict[str, str]
    origin: tuple[str, ...]
    parent: str | None = None


@lru_cache(maxsize=1)
def load_grid(path: Path = GRID_FILE) -> dict[str, Domain]:
    data = json.loads(path.read_text())
    grid = {
        d["key"]: Domain(key=d["key"], labels=d["labels"], origin=tuple(d.get("origin", ())), parent=d.get("parent"))
        for d in data["domains"]
    }
    for domain in grid.values():
        if domain.parent and domain.parent not in grid:
            raise ValueError(f"outcome domain {domain.key}: unknown parent {domain.parent}")
    return grid


def domain_path(key: str) -> list[str]:
    """The domain and its ancestors, nearest first (depression -> emotional_function)."""
    grid = load_grid()
    path = []
    while key:
        path.append(key)
        key = grid[key].parent
    return path


class OutcomeDomainService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def active_links(self, entity_ids) -> dict[UUID, list[EntityOutcomeDomain]]:
        ids = list(entity_ids)
        if not ids:
            return {}
        rows = (
            await self.db.execute(
                select(EntityOutcomeDomain).where(
                    EntityOutcomeDomain.entity_id.in_(ids), EntityOutcomeDomain.is_active.is_(True)
                )
            )
        ).scalars().all()
        out: dict[UUID, list[EntityOutcomeDomain]] = {}
        for row in rows:
            out.setdefault(row.entity_id, []).append(row)
        return out

    async def link(
        self,
        entity_id: UUID,
        domain_key: str,
        link_type: str,
        *,
        origin: str,
        reason: str | None = None,
        run_label: str | None = None,
        user_id: UUID | None = None,
    ) -> EntityOutcomeDomain:
        """Count the entity in one domain (aspect or instrument). Idempotent."""
        if link_type not in COUNTED:
            raise OutcomeDomainConflict(f"use link_composite for '{link_type}'")
        await self._check(entity_id, [domain_key], origin)
        existing = (await self.active_links([entity_id])).get(entity_id, [])
        for row in existing:
            if row.link_type == "covers":
                raise OutcomeDomainConflict("entity is a composite; deactivate its links first")
            if row.domain_key == domain_key and row.link_type == link_type:
                return row
            raise OutcomeDomainConflict(f"entity already counts in '{row.domain_key}'")
        return await self._add(entity_id, domain_key, link_type, origin, reason, run_label, user_id)

    async def link_composite(
        self,
        entity_id: UUID,
        domain_keys: list[str],
        *,
        origin: str,
        reason: str | None = None,
        run_label: str | None = None,
        user_id: UUID | None = None,
    ) -> list[EntityOutcomeDomain]:
        """Mark the entity as a composite covering two or more domains."""
        keys = sorted(set(domain_keys))
        if len(keys) < 2:
            raise OutcomeDomainConflict("a composite covers at least two domains")
        await self._check(entity_id, keys, origin)
        existing = (await self.active_links([entity_id])).get(entity_id, [])
        if any(row.link_type in COUNTED for row in existing):
            raise OutcomeDomainConflict("entity already counts in a domain")
        have = {row.domain_key: row for row in existing}
        rows = [have[k] for k in keys if k in have]
        for key in keys:
            if key not in have:
                rows.append(await self._add(entity_id, key, "covers", origin, reason, run_label, user_id))
        return rows

    async def deactivate(self, link_id: UUID, *, reason: str, user_id: UUID | None = None) -> None:
        row = await self.db.get(EntityOutcomeDomain, link_id)
        if row is None or not row.is_active:
            raise OutcomeDomainConflict("no active outcome domain link with this id")
        row.is_active = False
        row.deactivated_at = datetime.now(timezone.utc)
        row.deactivated_by_user_id = user_id
        row.deactivation_reason = reason
        await self.db.flush()

    async def deactivate_run(self, run_label: str, *, reason: str, user_id: UUID | None = None) -> int:
        rows = (
            await self.db.execute(
                select(EntityOutcomeDomain).where(
                    EntityOutcomeDomain.run_label == run_label, EntityOutcomeDomain.is_active.is_(True)
                )
            )
        ).scalars().all()
        for row in rows:
            await self.deactivate(row.id, reason=reason, user_id=user_id)
        return len(rows)

    async def _check(self, entity_id: UUID, keys: list[str], origin: str) -> None:
        grid = load_grid()
        unknown = [k for k in keys if k not in grid]
        if unknown:
            raise OutcomeDomainConflict(f"unknown outcome domain(s): {', '.join(unknown)}")
        if origin not in ORIGINS:
            raise OutcomeDomainConflict(f"unknown origin '{origin}'")
        entity = await self.db.get(Entity, entity_id)
        if entity is None or entity.is_merged or entity.is_rejected:
            raise OutcomeDomainConflict(f"entity {entity_id} does not exist or is no longer active")

    async def _add(self, entity_id, domain_key, link_type, origin, reason, run_label, user_id) -> EntityOutcomeDomain:
        row = EntityOutcomeDomain(
            entity_id=entity_id, domain_key=domain_key, link_type=link_type, origin=origin,
            reason=reason, run_label=run_label, created_by_user_id=user_id,
        )
        self.db.add(row)
        await self.db.flush()
        return row
