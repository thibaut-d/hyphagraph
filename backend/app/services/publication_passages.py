"""Resolve checked excerpts without searching by article or by a similar phrase."""

import hashlib
import json
from functools import lru_cache
from itertools import product
from pathlib import Path
from uuid import UUID

from pydantic import TypeAdapter
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.source_revision import SourceRevision
from app.schemas.passage import (
    ArticleCandidateEntry,
    ArticleIndex,
    ArticleLocation,
    PassageIndexEntry,
    PassageRead,
    TranscriptionRef,
)
from app.schemas.relation import RelationRead
from app.services.abstract_location import (
    MAX_IMPORT_PREFIX,
    WITH_TRANSCRIPT,
    candidate_text,
    imported_abstract,
)
from app.services.merge_history import merges_into

INDEX = Path(__file__).resolve().parents[2] / "data" / "publication_passages.json"
ARTICLES = INDEX.with_name("article_locations.json")
CANDIDATES = INDEX.with_name("article_candidates.json")


def digest(data: object) -> str:
    payload = json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(payload.encode()).hexdigest()


def finding_key(relation: RelationRead) -> str:
    """IDs vary across imports. Require the exact scientific content and participant roles."""
    return scientific_key(
        relation.kind,
        relation.direction,
        relation.scope,
        relation.evidence_context,
        [(r.role_type, r.entity_slug or "") for r in relation.roles],
    )


def scientific_key(kind, direction, scope, context, roles: list[tuple[str, str]]) -> str:
    return digest(
        dict(
            kind=kind,
            direction=direction,
            scope=scope,
            evidence_context=context,
            roles=sorted(roles),
        )
    )


def known_keys() -> set[str]:
    """Every finding for which a passage or an article location is recorded."""
    keys = {key for _, key in catalogue()}
    keys.update(entry.finding_sha256 for entry in candidate_index().values())
    for entry in article_index().values():
        keys.update(entry.matches, entry.ambiguous)
    return keys


async def as_recorded(db: AsyncSession, readings: list[RelationRead]) -> dict[UUID, RelationRead]:
    """Merged relations under the slugs their passage was recorded with.

    A finding key contains entity slugs, which a merge replaces. Only the roles listed in the
    merge records get a former slug back, and only when that gives an exact recorded key.
    """
    known = known_keys()
    unmatched = [r for r in readings if finding_key(r) not in known]
    former: dict[str, list[str]] = {}
    for merge in await merges_into(db, {role.entity_id for r in unmatched for role in r.roles}):
        for role_id in merge.moved_roles:
            former.setdefault(role_id, []).append(merge.source_slug)
    recorded = {}
    for relation in unmatched:
        slugs = [[role.entity_slug, *former.get(str(role.id), [])] for role in relation.roles]
        if all(len(names) == 1 for names in slugs):
            continue
        for names in product(*slugs):
            roles = [
                role.model_copy(update={"entity_slug": name})
                for role, name in zip(relation.roles, names)
            ]
            before = relation.model_copy(update={"roles": roles})
            if finding_key(before) in known:
                recorded[relation.id] = before
                break
    return recorded


@lru_cache(maxsize=1)
def article_index() -> dict[str, ArticleIndex]:
    return TypeAdapter(dict[str, ArticleIndex]).validate_json(ARTICLES.read_bytes())


def attach_article(ref: TranscriptionRef, key: str, title: str, doi: str, note: str) -> None:
    if not ref.pmcid:
        return
    entry = article_index().get(ref.pmid)
    if (
        not entry
        or entry.pmcid != ref.pmcid
        or entry.doi != doi
        or entry.title_sha256 != digest(title)
    ):
        return
    if key in entry.ambiguous:
        ref.ambiguous = True
        return
    if point := entry.matches.get(key):
        text = " ".join(note.split())
        excerpt = text[point.note_start : point.note_start + point.length]
        if len(excerpt) != point.length or digest(excerpt) != point.excerpt_sha256:
            raise ValueError("Invalid article coordinate")
        ref.article = ArticleLocation(
            **point.model_dump(), excerpt=excerpt, document_sha256=entry.document_sha256
        )


@lru_cache(maxsize=1)
def candidate_index() -> dict[UUID, ArticleCandidateEntry]:
    entries = TypeAdapter(list[ArticleCandidateEntry]).validate_json(CANDIDATES.read_bytes())
    index = {entry.relation_id: entry for entry in entries}
    if len(index) != len(entries):
        raise ValueError("Ambiguous relation in JATS candidate index")
    for entry in entries:
        point = entry.candidate
        if digest(point.excerpt) != point.excerpt_sha256:
            raise ValueError("Invalid JATS candidate excerpt")
    return index


def attach_candidate(
    ref: TranscriptionRef, relation: RelationRead, key: str, title: str, doi: str | None
) -> None:
    """Resolve an independently selected JATS span. Never infer a match from statistics."""
    if (
        ref.ambiguous
        or ref.article
        or not ref.pmcid
        or not relation.created_with_llm
        or relation.status != "confirmed"
        or {role.relation_revision_id for role in relation.roles} != {ref.relation_revision_id}
    ):
        return
    entry = candidate_index().get(relation.id)
    if (
        not entry
        or entry.source_id != relation.source_id
        or entry.source_revision_id != ref.source_revision_id
        or entry.relation_revision_id != ref.relation_revision_id
        or entry.line != ref.line
        or entry.pmid != ref.pmid
        or entry.pmcid != ref.pmcid
        or entry.doi != doi
        or entry.title_sha256 != digest(title)
        or entry.finding_sha256 != key
        or not any(role.entity_slug == entry.subject for role in relation.roles)
    ):
        return
    edition = article_index().get(ref.pmid)
    if edition and (
        edition.pmcid != ref.pmcid
        or edition.doi != doi
        or edition.document_sha256 != entry.candidate.document_sha256
        or key in edition.ambiguous
        or key in edition.matches
    ):
        return
    ref.article_candidate = entry.candidate.model_copy()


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
    eligible = [
        r for r in readings if r.roles and r.evidence_context and r.status == "confirmed"
    ]
    recorded = await as_recorded(db, eligible)
    for relation in readings:
        relation.abstract_match = None
        relation.transcription_ref = None
        relation.passage = None
        if not relation.roles or not relation.evidence_context or relation.status != "confirmed":
            continue
        revisions = {role.relation_revision_id for role in relation.roles}
        if len(revisions) != 1:
            continue
        key = finding_key(recorded.get(relation.id, relation))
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
                if ref := relation.transcription_ref:
                    doi = source.source_metadata.get("doi")
                    attach_article(ref, key, source.title, doi, assertion)
                    attach_candidate(ref, recorded.get(relation.id, relation), key, source.title, doi)
