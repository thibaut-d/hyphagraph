"""
Cache of serialized readings (inference, roll-ups, domains, detail of an entity).

A reading recomputes every claim of an entity from all its relations: 2 to 6 s for
fibromyalgia, with several readings per page and a single API process, so pages took up
to a minute under a few concurrent visitors (UI check of 2026-12-04). Readings depend
only on the graph, never on the visitor.

Validity: a "graph stamp" read from PostgreSQL's per-table write counters
(pg_stat_user_tables, inserts + updates + deletes) on the tables a reading reads. Any
write there, including scripts writing straight to the database, changes the stamp and
the cached readings are recomputed. PostgreSQL flushes these counters at commit, or up
to ~10 s later for an idle session, so a change can take that long to show. Tables that
change for other reasons (sign-ins, audit logs, extractions awaiting review) are left
out so they do not empty the cache. Without PostgreSQL (tests on SQLite) the stamp is
None and nothing is cached.

Per process, bounded in bytes (least recently used dropped first) and in age. The age
bound is only a safety net (the stamp already tracks every write): 30 min made the
/inferences index cold again (~15 s) for the first visitor of each half hour, so it is
12 h. scripts/warm-readings.sh fills the cache after a release.
"""
from __future__ import annotations

import json
import logging
import time
from collections import OrderedDict
from typing import NamedTuple
from uuid import UUID

from pydantic import TypeAdapter
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.relation_repo import RelationSelection
from app.schemas.common_types import ScopeFilter
from app.schemas.inference import InferenceRead
from app.services.inference.claims import COMPARATOR_ROLES

logger = logging.getLogger(__name__)

GRAPH_TABLES = (
    "entities", "entity_categories", "entity_decompositions", "entity_merge_records",
    "entity_outcome_domains", "entity_revisions", "entity_subsumptions", "entity_terms",
    "relation_revisions", "relation_role_revisions", "relation_types", "relations",
    "semantic_role_types", "source_revisions", "sources", "ui_categories",
)

_STAMP = text(
    "SELECT coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0)::bigint "
    "FROM pg_stat_user_tables WHERE relname = ANY(:tables)"
)


async def graph_stamp(db: AsyncSession) -> int | None:
    """The graph tables' write counter, or None when it cannot be read (not PostgreSQL)."""
    if db.bind is None or db.bind.dialect.name != "postgresql":
        return None
    try:
        return int((await db.execute(_STAMP, {"tables": list(GRAPH_TABLES)})).scalar_one())
    except Exception:  # never let the cache break a reading
        logger.warning("Graph stamp unavailable; reading not cached", exc_info=True)
        return None


def reading_key(kind: str, entity_id: UUID, scope: ScopeFilter | None) -> tuple:
    return kind, str(entity_id), json.dumps(scope, sort_keys=True, default=str)


_INDEX = TypeAdapter(tuple[dict[UUID, UUID], dict[str, list[UUID]], dict[UUID, str | None]])


def _claim_index(reading: InferenceRead) -> bytes:
    """Keep ordered IDs, revisions and the comparator slugs that affect grouping."""
    revisions: dict[UUID, UUID] = {}
    comparators: dict[UUID, str | None] = {}
    for rows in reading.relations_by_kind.values():
        for relation in rows:
            ids = {role.relation_revision_id for role in relation.roles}
            if len(ids) != 1 or relation.id in revisions:
                return b""
            revisions[relation.id] = ids.pop()
            for role in relation.roles:
                if role.role_type in COMPARATOR_ROLES:
                    comparators[role.entity_id] = role.entity_slug
    members = {claim.claim_id: claim.relation_ids for claim in reading.claim_inferences}
    if not members or len(members) != len(reading.claim_inferences):
        return b""
    return _INDEX.dump_json((revisions, members, comparators))


class _Entry(NamedTuple):
    stamp: int
    stored_at: float
    body: bytes
    claim_index: bytes


class ReadingCache:
    def __init__(self, max_bytes: int = 150_000_000, max_age: float = 12 * 3600.0):
        self.max_bytes = max_bytes
        self.max_age = max_age
        self._items: OrderedDict[tuple, _Entry] = OrderedDict()
        self._bytes = 0

    def _entry(self, key: tuple, stamp: int | None) -> _Entry | None:
        if stamp is None:
            return None
        item = self._items.get(key)
        if item is None:
            return None
        if item.stamp != stamp or time.monotonic() - item.stored_at > self.max_age:
            self._drop(key)
            return None
        self._items.move_to_end(key)
        return item

    def get(self, key: tuple, stamp: int | None) -> bytes | None:
        entry = self._entry(key, stamp)
        return entry.body if entry else None

    def direct_claim(
        self, entity_id: UUID, claim_id: str, stamp: int | None
    ) -> RelationSelection | None:
        entry = self._entry(reading_key("inference", entity_id, None), stamp)
        if not entry or not entry.claim_index:
            return None
        revisions, members, comparators = _INDEX.validate_json(entry.claim_index)
        ids = members.get(claim_id)
        if not ids or len(set(ids)) != len(ids) or any(rid not in revisions for rid in ids):
            return None
        return RelationSelection(revisions, ids, comparators)

    def put(
        self, key: tuple, stamp: int | None, body: bytes, *, reading: InferenceRead | None = None
    ) -> None:
        if stamp is None or len(body) > self.max_bytes:
            return
        index = b""
        if reading and key == reading_key("inference", reading.entity_id, None):
            index = _claim_index(reading)
            if len(body) + len(index) > self.max_bytes:
                index = b""
        self._drop(key)
        self._items[key] = _Entry(stamp, time.monotonic(), body, index)
        self._bytes += len(body) + len(index)
        while self._bytes > self.max_bytes:
            self._drop(next(iter(self._items)))

    def clear(self) -> None:
        self._items.clear()
        self._bytes = 0

    def _drop(self, key: tuple) -> None:
        item = self._items.pop(key, None)
        if item is not None:
            self._bytes -= len(item.body) + len(item.claim_index)


READINGS = ReadingCache()
