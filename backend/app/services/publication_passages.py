"""Resolve checked excerpts without searching by article or by a similar phrase."""

import hashlib
import json
from functools import lru_cache
from pathlib import Path

from pydantic import TypeAdapter
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.source_revision import SourceRevision
from app.schemas.passage import PassageIndexEntry, PassageRead
from app.schemas.relation import RelationRead

INDEX = Path(__file__).resolve().parents[2] / "data" / "publication_passages.json"


def digest(data: object) -> str:
    payload = json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(payload.encode()).hexdigest()


def finding_key(relation: RelationRead) -> str:
    """IDs vary across imports. Require the exact scientific content and participant roles."""
    return digest(
        {
            "kind": relation.kind,
            "direction": relation.direction,
            "scope": relation.scope,
            "evidence_context": relation.evidence_context,
            "roles": sorted((r.role_type, r.entity_slug or "") for r in relation.roles),
        }
    )


@lru_cache(maxsize=1)
def catalogue() -> dict[tuple[str, str], PassageIndexEntry]:
    entries = TypeAdapter(list[PassageIndexEntry]).validate_json(INDEX.read_bytes())
    index = {(row.publication_url, row.finding_sha256): row for row in entries}
    if len(index) != len(entries):
        raise ValueError("Ambiguous finding in publication passage index")
    return index


async def attach_passages(db: AsyncSession, readings: list[RelationRead]) -> None:
    """One bounded lookup across a reading. Never disclose uploaded document contents."""
    index = catalogue()
    keys = {key for _, key in index}
    candidates = []
    for relation in readings:
        if not relation.roles or not relation.evidence_context:
            continue
        key = finding_key(relation)
        if key in keys:
            candidates.append((relation, key))
    if not candidates:
        return
    rows = await db.execute(
        select(
            SourceRevision.source_id,
            SourceRevision.id,
            SourceRevision.url,
            SourceRevision.title,
            SourceRevision.year,
        ).where(
            SourceRevision.source_id.in_({r.source_id for r, _ in candidates}),
            SourceRevision.is_current.is_(True),
            SourceRevision.status == "confirmed",
        )
    )
    sources = {row.source_id: row for row in rows}
    for relation, key in candidates:
        source = sources.get(relation.source_id)
        if source is None:
            continue
        entry = index.get((source.url, key))
        revisions = {role.relation_revision_id for role in relation.roles}
        if (
            not entry
            or (source.title, source.year) != (entry.title, entry.year)
            or len(revisions) != 1
        ):
            continue
        relation.passage = PassageRead(
            source_revision_id=source.id,
            relation_revision_id=revisions.pop(),
            **entry.passage.model_dump(),
        )
