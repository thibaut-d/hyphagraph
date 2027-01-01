"""
Display names for entities created by extraction.

Extraction creates entities with a slug ("selective-serotonin-reuptake-inhibitors") but no
human name. This service asks the light LLM (prefill model) for the preferred display name in
each interface language ("SSRIs" / "ISRS") and stores it as the entity's display term.
Batched: one call names many entities. Existing display names are never overwritten.
"""
import json
import logging
from uuid import UUID

from sqlalchemy import and_, exists, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.llm.base import LLMError, LLMProvider
from app.llm.client import get_prefill_llm_provider, is_llm_available
from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.models.staged_extraction import StagedExtraction

logger = logging.getLogger(__name__)

INTERFACE_LANGUAGES = ("en", "fr")
MAX_NAME_LENGTH = 80
_CREATED = "entities_awaiting_a_name"  # key in AsyncSession.info

SYSTEM_PROMPT = """You name biomedical entities for a clinical knowledge base.
For each entity give the preferred display name in each requested language: the standard
term a clinician would use, short (at most 6 words), generic (international non-proprietary)
drug names, usual abbreviations kept when they are the common name in that language (SSRIs in
English, ISRS in French). Start every name with a capital letter and keep the rest in sentence
case ("Mechanical hyperalgesia", "Hyperalgésie mécanique"), except symbols whose case matters
("miR-21", "pH").

The slug defines the entity. The source wording comes from one study among many: use it only
to understand an ambiguous slug or abbreviation. Never add to the name an instrument, threshold,
dose, rate, population or other detail that the slug does not carry: "fatigue-severity" found as
"FSS score" is "Fatigue severity", not "Fatigue severity (FSS)". Keep every detail the slug does
carry. Never invent a meaning."""

PROMPT = """Languages: {languages}

Entities (slug, then the wording of one study when available):
{entities}

Respond with JSON: {{"names": {{"<slug>": {{"<language>": "<display name>", ...}}, ...}}}}"""


async def _entities_missing_names(
    db: AsyncSession, languages: tuple[str, ...], limit: int | None, entity_ids: set[UUID] | None = None
):
    named_in_all = [
        exists().where(
            EntityTerm.entity_id == Entity.id,
            EntityTerm.is_display_name.is_(True),
            EntityTerm.language == language,
        )
        for language in languages
    ]
    query = (
        select(Entity.id, EntityRevision.slug)
        .join(EntityRevision, (EntityRevision.entity_id == Entity.id) & EntityRevision.is_current.is_(True))
        .where(Entity.is_merged.is_(False), Entity.is_rejected.is_(False))
        .where(~and_(*named_in_all))
        .order_by(EntityRevision.slug)
    )
    if entity_ids is not None:
        query = query.where(Entity.id.in_(entity_ids))
    if limit:
        query = query.limit(limit)
    return (await db.execute(query)).all()


async def _source_wording(db: AsyncSession, entity_ids: list[UUID]) -> dict[UUID, str]:
    rows = await db.execute(
        select(StagedExtraction.materialized_entity_id, StagedExtraction.extraction_data).where(
            StagedExtraction.materialized_entity_id.in_(entity_ids)
        )
    )
    wording: dict[UUID, str] = {}
    for entity_id, data in rows.all():
        span = (data or {}).get("text_span")
        if span and entity_id not in wording:
            wording[entity_id] = str(span)[:120]
    return wording


async def _store(db: AsyncSession, entity_id: UUID, language: str, name: str) -> bool:
    name = " ".join(name.split())[:MAX_NAME_LENGTH]
    if not name:
        return False
    terms = (
        await db.execute(select(EntityTerm).where(EntityTerm.entity_id == entity_id, EntityTerm.language == language))
    ).scalars().all()
    if any(term.is_display_name for term in terms):
        return False
    same = next((term for term in terms if term.term == name), None)
    if same:
        same.is_display_name = True
    else:
        db.add(EntityTerm(entity_id=entity_id, term=name, language=language, display_order=0, is_display_name=True))
    return True


async def fill_missing_display_names(
    db: AsyncSession,
    llm: LLMProvider,
    *,
    languages: tuple[str, ...] = INTERFACE_LANGUAGES,
    batch_size: int = 40,
    limit: int | None = None,
    entity_ids: set[UUID] | None = None,
) -> int:
    """Name active entities lacking a display name in one of `languages`, all of them or only
    `entity_ids`. Returns the number of display names stored. LLM errors skip the batch (names stay missing, nothing breaks)."""
    missing = await _entities_missing_names(db, languages, limit, entity_ids)
    stored = 0
    for start in range(0, len(missing), batch_size):
        batch = missing[start:start + batch_size]
        wording = await _source_wording(db, [entity_id for entity_id, _ in batch])
        listing = "\n".join(
            f"- {slug}" + (f" — {json.dumps(wording[entity_id])}" if entity_id in wording else "")
            for entity_id, slug in batch
        )
        try:
            response = await llm.generate_json(
                prompt=PROMPT.format(languages=", ".join(languages), entities=listing),
                system_prompt=SYSTEM_PROMPT,
                max_tokens=4000,
            )
        except LLMError as exc:
            logger.warning("Display-name batch skipped: %s", exc)
            continue
        names = response.get("names") if isinstance(response.get("names"), dict) else {}
        for entity_id, slug in batch:
            entry = names.get(slug)
            if not isinstance(entry, dict):
                continue
            for language in languages:
                value = entry.get(language)
                if isinstance(value, str) and await _store(db, entity_id, language, value):
                    stored += 1
        await db.commit()
    logger.info("Stored %d display names for %d entities", stored, len(missing))
    return stored


def remember_created_entity(db: AsyncSession, entity_id: UUID) -> None:
    """Called wherever extraction creates an entity, so the import can name it once committed."""
    db.info.setdefault(_CREATED, set()).add(entity_id)


async def name_created_entities(db: AsyncSession) -> list[str]:
    """Name the entities this session created, and only those: the older backlog is a separate,
    deliberate run of scripts/fill_display_names.py. Returns the slugs still lacking a name, for
    the import to report. The entities themselves are kept either way."""
    created = db.info.pop(_CREATED, set())
    if not created:
        return []
    if is_llm_available():
        await fill_missing_display_names(db, get_prefill_llm_provider(), entity_ids=created)
    unnamed = [slug for _, slug in await _entities_missing_names(db, INTERFACE_LANGUAGES, None, created)]
    if unnamed:
        logger.error("%d new entities have no display name: %s", len(unnamed), ", ".join(unnamed))
    return unnamed
