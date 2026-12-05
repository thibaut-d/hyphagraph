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

import logging
import time
from collections import OrderedDict

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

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


class ReadingCache:
    def __init__(self, max_bytes: int = 150_000_000, max_age: float = 12 * 3600.0):
        self.max_bytes = max_bytes
        self.max_age = max_age
        self._items: OrderedDict[tuple, tuple[int, float, bytes]] = OrderedDict()
        self._bytes = 0

    def get(self, key: tuple, stamp: int | None) -> bytes | None:
        if stamp is None:
            return None
        item = self._items.get(key)
        if item is None:
            return None
        item_stamp, stored_at, body = item
        if item_stamp != stamp or time.monotonic() - stored_at > self.max_age:
            self._drop(key)
            return None
        self._items.move_to_end(key)
        return body

    def put(self, key: tuple, stamp: int | None, body: bytes) -> None:
        if stamp is None or len(body) > self.max_bytes:
            return
        self._drop(key)
        self._items[key] = (stamp, time.monotonic(), body)
        self._bytes += len(body)
        while self._bytes > self.max_bytes:
            self._drop(next(iter(self._items)))

    def clear(self) -> None:
        self._items.clear()
        self._bytes = 0

    def _drop(self, key: tuple) -> None:
        item = self._items.pop(key, None)
        if item is not None:
            self._bytes -= len(item[2])


READINGS = ReadingCache()
