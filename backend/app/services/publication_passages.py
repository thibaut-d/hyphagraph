"""Resolve checked excerpts without searching by article or by a similar phrase."""

import hashlib
import json
from functools import lru_cache
from pathlib import Path

from pydantic import TypeAdapter
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.source_revision import SourceRevision
from app.schemas.passage import PassageIndexEntry, PassageRead
from app.schemas.relation import RelationRead
from app.services.abstract_location import (
    MAX_IMPORT_PREFIX,
    WITH_TRANSCRIPT,
    candidate_text,
    imported_abstract,
)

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
        relation.abstract_match = None
        relation.transcription_ref = None
        relation.passage = None
        if not relation.roles or not relation.evidence_context or relation.status != "confirmed":
            continue
        revisions = {role.relation_revision_id for role in relation.roles}
        if len(revisions) != 1:
            continue
        key = finding_key(relation)
        assertion = candidate_text(relation.evidence_context)
        if key in keys or assertion:
            candidates.append((relation, revisions.pop(), key, assertion))
    if not candidates:
        return

    sr = SourceRevision
    imported = and_(
        sr.url.like("https://pubmed.ncbi.nlm.nih.gov/%"),
        sr.source_metadata["import_method"].as_string() == "pubmed_api",
        sr.document_format == "txt",
        or_(sr.document_file_name == WITH_TRANSCRIPT, sr.document_file_name.like("pubmed%.txt")),
    )
    rows = await db.execute(
        select(
            sr.source_id,
            sr.id,
            sr.url,
            sr.title,
            sr.year,
            sr.document_file_name,
            sr.source_metadata,
            case((imported, func.substr(sr.document_text, 1, MAX_IMPORT_PREFIX + 1))).label(
                "prefix"
            ),
        ).where(
            sr.source_id.in_({r.source_id for r, *_ in candidates}),
            sr.is_current.is_(True),
            sr.status == "confirmed",
        )
    )
    sources = {row.source_id: row for row in rows}
    abstracts = {}
    for relation, revision, key, assertion in candidates:
        source = sources.get(relation.source_id)
        if source is None:
            continue
        entry = index.get((source.url, key))
        if entry and (source.title, source.year) == (entry.title, entry.year):
            relation.passage = PassageRead(
                source_revision_id=source.id,
                relation_revision_id=revision,
                **entry.passage.model_dump(),
            )
            continue
        if not assertion:
            continue
        if source.id not in abstracts:
            abstracts[source.id] = imported_abstract(
                revision=source.id,
                url=source.url,
                metadata=source.source_metadata,
                title=source.title,
                filename=source.document_file_name,
                prefix=source.prefix,
            )
        if abstract := abstracts[source.id]:
            relation.abstract_match = abstract.locate(assertion, revision)
            if not relation.abstract_match:
                relation.transcription_ref = abstract.transcription_ref(assertion, revision)
