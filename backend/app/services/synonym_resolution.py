"""
Synonym resolution of new entities (TODO.md, "Synonym resolution of new entities").

Extraction links a slug to an existing entity only on an exact slug, a known term, a
plural or hyphenation variant, or a split compound (materialization.resolve_entity_id).
Rewordings ("autonomic-nervous-system-functioning" for "...-function",
"tear-film-disruption" for "tear-film-disturbances") therefore create a duplicate.

After each ingestion batch, every entity created since a given time is compared with
the graph:
1. candidates: existing entities sharing rare word stems with it (no LLM);
2. the light LLM picks the candidate that is a strict synonym, if any;
3. the main model checks each proposed pair; only "same" is kept (in doubt, no change);
4. the new entity is merged into the existing one (EntityMergeService, reversible:
   scripts/undo_consolidation.py --run <label>).
"""
import math
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.llm.base import LLMError
from app.llm.spend import SPEND
from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision

SYSTEM = "You curate a biomedical knowledge graph. Answer with JSON only."

VERIFY_PROMPT = """Each line pairs two entities of a biomedical knowledge graph (slug — English name).
Answer "same" only when both denote exactly the same concept, so that every finding about one is
a finding about the other (abbreviation, spelling, synonym). Answer "different" when one is
broader or narrower (a drug and its class, a gene and one of its variants, a measure and a low
value of it), a drug or drug class and its mechanism of action, a different version, dose, route, formulation, enantiomer or combination, a
measure and one response category or threshold of it ("global impression" / "much improved"),
or merely related.

Respond with JSON: {{"answers": {{"<id>": "same" | "different", ...}}}}

{pairs}"""

PROPOSE_PROMPT = """New entities were just extracted into a knowledge graph about pain. For each one,
the closest existing entities are listed (slug — English name). Pick the existing entity that
is a STRICT synonym of the new one: the same concept written differently (abbreviation, spelling,
word order, grammatical form such as "functioning" / "function", "disruption" / "disturbance",
an instrument with or without "score" or "scale").

Answer "none" when no candidate is the same concept, in particular when a candidate is:
- broader or narrower (pain / low back pain; suicidal ideation / suicide attempt),
- a different measure, threshold, version, dose, route or population,
- a disease and its symptom, a drug and its class, or merely related.
When unsure, answer "none".

Respond with JSON: {{"answers": {{"<new id>": "<candidate slug>" | "none", ...}}}}

{blocks}"""

STOPWORDS = frozenset(
    "a an and as at by for from in into of on or the to with without vs versus per related "
    "induced associated level levels".split()
)
_SUFFIXES = ("ations", "ation", "ings", "ing", "ities", "ity", "ness", "ments", "ment",
             "ies", "es", "s", "al", "ic", "ed")
STEM_LENGTH = 6
MAX_CANDIDATES = 8


def stems(*texts: str) -> frozenset[str]:
    """Crude word stems: "suicidality" and "suicidal" share "suicid", "functioning" and
    "function" share "functi". Good enough to retrieve candidates; the LLM decides."""
    out = set()
    for text in texts:
        for word in re.split(r"[^a-z0-9]+", (text or "").lower()):
            if not word or word in STOPWORDS:
                continue
            for suffix in _SUFFIXES:
                if word.endswith(suffix) and len(word) - len(suffix) >= 4:
                    word = word[: -len(suffix)]
                    break
            if word.endswith("al") and len(word) >= 6:  # "suicidal" after "ity" was removed
                word = word[:-2]
            out.add(word[:STEM_LENGTH])
    return frozenset(out)


@dataclass(frozen=True)
class EntityRow:
    id: UUID
    slug: str
    name: str
    summary: str | None
    uses: int
    created_at: datetime
    stems: frozenset[str] = field(default_factory=frozenset)


def candidates_for(new: EntityRow, pool: list[EntityRow], k: int = MAX_CANDIDATES) -> list[EntityRow]:
    """Existing entities sharing the rarest stems with `new` (IDF-weighted Jaccard)."""
    df: dict[str, int] = {}
    for row in pool:
        for stem in row.stems:
            df[stem] = df.get(stem, 0) + 1
    total = len(pool) + 1

    def idf(stem: str) -> float:
        return math.log(total / (1 + df.get(stem, 0))) + 1.0

    scored = []
    for row in pool:
        if row.id == new.id:
            continue
        shared = new.stems & row.stems
        if not shared:
            continue
        score = sum(idf(s) for s in shared) / sum(idf(s) for s in new.stems | row.stems)
        scored.append((score, row.uses, row))
    scored.sort(key=lambda item: (-item[0], -item[1], item[2].slug))
    return [row for _, _, row in scored[:k]]


def keep_of(a: EntityRow, b: EntityRow) -> tuple[EntityRow, EntityRow]:
    """(merged, kept): the most used entity is kept, the older one on a tie."""
    kept = max((a, b), key=lambda r: (r.uses, -r.created_at.timestamp()))
    return (b if kept is a else a), kept


@dataclass
class SynonymReport:
    checked: int = 0
    proposed: int = 0
    confirmed: list[tuple[str, str]] = field(default_factory=list)
    merged: int = 0
    refused: list[str] = field(default_factory=list)
    skipped_llm: str | None = None
    llm_errors: int = 0

    def as_dict(self) -> dict:
        return {
            "checked": self.checked,
            "proposed": self.proposed,
            "merged": self.merged,
            "merges": [f"{a} -> {b}" for a, b in self.confirmed],
            "refused": self.refused,
            **({"llm_errors": self.llm_errors} if self.llm_errors else {}),
            **({"skipped": self.skipped_llm} if self.skipped_llm else {}),
        }


async def load_entities(db: AsyncSession) -> list[EntityRow]:
    uses = (
        select(RelationRoleRevision.entity_id, func.count().label("uses"))
        .join(RelationRevision, RelationRevision.id == RelationRoleRevision.relation_revision_id)
        .where(RelationRevision.is_current.is_(True))
        .group_by(RelationRoleRevision.entity_id)
        .subquery()
    )
    display = (
        select(EntityTerm.entity_id, func.min(EntityTerm.term).label("term"))
        .where(EntityTerm.is_display_name.is_(True), EntityTerm.language == "en")
        .group_by(EntityTerm.entity_id)
        .subquery()
    )
    rows = (
        await db.execute(
            select(Entity.id, Entity.created_at, EntityRevision.slug, EntityRevision.summary, display.c.term, uses.c.uses)
            .join(EntityRevision, (EntityRevision.entity_id == Entity.id) & EntityRevision.is_current.is_(True))
            .outerjoin(display, display.c.entity_id == Entity.id)
            .outerjoin(uses, uses.c.entity_id == Entity.id)
            .where(Entity.is_merged.is_(False), Entity.is_rejected.is_(False))
        )
    ).all()
    out = []
    for r in rows:
        name = r.term or r.slug.replace("-", " ")
        summary = r.summary.get("en") if isinstance(r.summary, dict) else None
        created = r.created_at if r.created_at.tzinfo else r.created_at.replace(tzinfo=timezone.utc)
        out.append(EntityRow(
            id=r.id, slug=r.slug, name=name, summary=summary, uses=r.uses or 0,
            created_at=created, stems=stems(r.slug, name),
        ))
    return out


async def undone_pairs(db: AsyncSession) -> set[frozenset]:
    """Pairs whose merge was undone (a reviewed "no"): never proposed again."""
    from app.models.entity_merge_record import EntityMergeRecord

    rows = (
        await db.execute(
            select(EntityMergeRecord.source_entity_id, EntityMergeRecord.target_entity_id)
            .where(EntityMergeRecord.undone_at.is_not(None))
        )
    ).all()
    return {frozenset(row) for row in rows}


async def propose(llm, items: list[tuple[EntityRow, list[EntityRow]]]) -> list[tuple[EntityRow, EntityRow]]:
    blocks = []
    for i, (new, cands) in enumerate(items):
        summary = f" Summary: {new.summary[:240]}" if new.summary else ""
        lines = "\n".join(f"    - {c.slug} — {c.name}" for c in cands)
        blocks.append(f"N{i}: {new.slug} — {new.name}.{summary}\n  candidates:\n{lines}")
    response = await llm.generate_json(
        prompt=PROPOSE_PROMPT.format(blocks="\n\n".join(blocks)), system_prompt=SYSTEM, max_tokens=4000
    )
    answers = response.get("answers") if isinstance(response.get("answers"), dict) else {}
    pairs = []
    for i, (new, cands) in enumerate(items):
        pick = answers.get(f"N{i}") or answers.get(str(i))
        match = next((c for c in cands if c.slug == pick), None)
        if match:
            pairs.append((new, match))
    return pairs


async def verify(llm, pairs: list[tuple[EntityRow, EntityRow]]) -> list[tuple[EntityRow, EntityRow]]:
    """Second opinion by the main model on every proposed pair; keep only "same"."""
    if not pairs:
        return []
    def show(row: EntityRow) -> str:
        return f"{row.slug} — {row.name}" + (f" ({row.summary[:160]})" if row.summary else "")

    lines = "\n".join(f"- id {i}: {show(a)}  |  {show(b)}" for i, (a, b) in enumerate(pairs))
    response = await llm.generate_json(
        prompt=VERIFY_PROMPT.format(pairs=lines), system_prompt=SYSTEM, max_tokens=4000
    )
    answers = response.get("answers") if isinstance(response.get("answers"), dict) else {}
    return [pair for i, pair in enumerate(pairs) if answers.get(str(i)) == "same"]


async def resolve_new_synonyms(
    db: AsyncSession,
    since: datetime,
    *,
    run_label: str,
    propose_llm,
    verify_llm,
    apply: bool = True,
    max_cost: float | None = None,
    chunk: int = 25,
    after_slug: str | None = None,
) -> SynonymReport:
    """Merge entities created since `since` into an existing strict synonym. Commits each merge.

    A pair whose merge was undone is never proposed again. `after_slug` resumes an
    interrupted run (entities are processed in slug order)."""
    from app.services.entity_merge_service import EntityMergeService

    report = SynonymReport()
    pool = await load_entities(db)
    new_rows = sorted(
        (r for r in pool if r.created_at >= since and (after_slug is None or r.slug > after_slug)),
        key=lambda r: r.slug,
    )
    report.checked = len(new_rows)
    refused = await undone_pairs(db)
    items = []
    for row in new_rows:
        cands = [c for c in candidates_for(row, pool) if frozenset((row.id, c.id)) not in refused]
        if cands:
            items.append((row, cands))

    confirmed: list[tuple[EntityRow, EntityRow]] = []
    for start in range(0, len(items), chunk):
        if max_cost is not None and SPEND.usd >= max_cost:
            report.skipped_llm = f"spend cap ${max_cost:.2f} reached"
            break
        try:
            proposed = await propose(propose_llm, items[start:start + chunk])
            report.proposed += len(proposed)
            confirmed.extend(await verify(verify_llm, proposed))
        except LLMError:  # one unreadable answer must not stop the run
            report.llm_errors += 1
            continue

    unique: dict[frozenset, tuple[EntityRow, EntityRow]] = {}
    for a, b in confirmed:  # two new synonyms may each propose the other
        unique.setdefault(frozenset((a.id, b.id)), (a, b))
    confirmed = list(unique.values())

    merged_into: dict[UUID, EntityRow] = {}
    service = EntityMergeService(db)
    for a, b in confirmed:
        a, b = merged_into.get(a.id, a), merged_into.get(b.id, b)
        if a.id == b.id:
            continue
        source, target = keep_of(a, b)
        report.confirmed.append((source.slug, target.slug))
        if not apply:
            continue
        try:
            await service.merge_entities(
                source.id, target.id, preserve_source_slug_as_term=True,
                run_label=run_label, reason=f"{run_label}: strict synonym of {target.slug}",
            )
        except ValueError as exc:
            report.refused.append(f"{source.slug} -> {target.slug}: {exc}")
            continue
        merged_into[source.id] = target
        for key, value in list(merged_into.items()):
            if value.id == source.id:
                merged_into[key] = target
        report.merged += 1
    return report
