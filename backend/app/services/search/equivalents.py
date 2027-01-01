"""Extend a query with the names already recorded for the concepts it names."""
import re

from sqlalchemy import select, union_all
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.schemas.search import QueryEquivalent
from app.services.entity_display_name_service import INTERFACE_LANGUAGES

from .common import QueryPart, fold, made_only_of

MAX_WORDS = 8  # longest concept name looked up inside a query
SLUG = re.compile(r"[a-z0-9]+(-[a-z0-9]+)+")  # a merge keeps the absorbed slug as a name


def _current(statement):
    return (
        statement.join(EntityRevision, EntityRevision.entity_id == Entity.id)
        .where(EntityRevision.is_current == True, EntityRevision.status == "confirmed")
        .where(Entity.is_rejected == False, Entity.is_merged == False)
    )


async def find_equivalents(db: AsyncSession, query: str) -> list[QueryEquivalent]:
    """Other names of each concept named in full, longest name first.

    Names are kept in the interface languages, or without a language (drug names, codes).
    Abbreviations are left out in both directions, and so is a name shared by several
    concepts: either could bring in an unrelated subject.
    """
    words = fold(query).split()
    spans = {
        " ".join(words[i:j]): None
        for i in range(len(words))
        for j in range(i + 1, min(len(words), i + MAX_WORDS) + 1)
    }
    if not spans:
        return []
    unique_words = list(dict.fromkeys(words))
    named = union_all(
        _current(select(Entity.id.label("entity_id"), EntityRevision.slug.label("name")).select_from(Entity))
        .where(made_only_of(EntityRevision.slug, unique_words)),
        _current(
            select(Entity.id, EntityTerm.term)
            .select_from(Entity)
            .join(EntityTerm, EntityTerm.entity_id == Entity.id)
        ).where(made_only_of(EntityTerm.term, unique_words)),
    )
    owners: dict[str, set] = {}
    for entity_id, name in (await db.execute(named)).all():
        owners.setdefault(fold(name), set()).add(entity_id)

    chosen: list[tuple[str, object]] = []
    start = 0
    while start < len(words):
        for end in range(min(len(words), start + MAX_WORDS), start, -1):
            span = " ".join(words[start:end])
            if span in owners:
                if len(owners[span]) == 1:
                    chosen.append((span, next(iter(owners[span]))))
                start = end
                break
        else:
            start += 1
    if not chosen:
        return []

    ids = {entity_id for _, entity_id in chosen}
    slugs = dict(
        (
            await db.execute(
                select(EntityRevision.entity_id, EntityRevision.slug).where(
                    EntityRevision.entity_id.in_(ids), EntityRevision.is_current == True
                )
            )
        ).all()
    )
    terms: dict[object, list[tuple[str, str, str | None]]] = {}
    for entity_id, term, kind, language in (
        await db.execute(
            select(EntityTerm.entity_id, EntityTerm.term, EntityTerm.term_kind, EntityTerm.language)
            .where(EntityTerm.entity_id.in_(ids))
            .order_by(EntityTerm.display_order.asc().nullslast(), EntityTerm.term)
        )
    ).all():
        terms.setdefault(entity_id, []).append((term, kind, language))

    result = []
    for span, entity_id in chosen:
        recorded = terms.get(entity_id, [])
        if any(fold(term) == span and kind == "abbreviation" for term, kind, _ in recorded):
            continue
        usable = [
            term
            for term, kind, language in recorded
            if kind != "abbreviation" and (language is None or language in INTERFACE_LANGUAGES)
        ]
        # A recorded spelling wins over the same name read from a slug.
        written = [term for term in usable if not SLUG.fullmatch(term)]
        former = [term.replace("-", " ") for term in usable if SLUG.fullmatch(term)]
        names: dict[str, str] = {}
        for name in [slugs[entity_id].replace("-", " "), *written, *former]:
            key = fold(name)
            # A name that contains the typed words is already found by them.
            if len(key) > 3 and span not in key:
                names.setdefault(key, name)
        # Likewise for a name that contains a shorter one.
        names = {
            key: name
            for key, name in names.items()
            if not any(other != key and f" {other}" in f" {key}" for other in names)
        }
        if names:
            result.append(QueryEquivalent(term=span, names=list(names.values())))
    return result


def query_parts(query: str, equivalents: list[QueryEquivalent]) -> list[QueryPart]:
    words = fold(query).split()
    parts: list[QueryPart] = []
    pending = [(tuple(e.term.split()), tuple(fold(n) for n in e.names)) for e in equivalents]
    start = 0
    while start < len(words):
        if pending and tuple(words[start : start + len(pending[0][0])]) == pending[0][0]:
            typed, names = pending.pop(0)
            parts.append(QueryPart(typed, names))
            start += len(typed)
        else:
            parts.append(QueryPart((words[start],)))
            start += 1
    return parts
