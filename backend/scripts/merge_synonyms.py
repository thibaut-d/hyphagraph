"""
Merge entities that name the same concept ("fiq" / "fibromyalgia-impact-questionnaire").

    uv run python scripts/merge_synonyms.py                 # propose groups (light LLM), change nothing
    uv run python scripts/merge_synonyms.py --apply         # propose and merge (back up the DB first!)
    uv run python scripts/merge_synonyms.py --plan p.json   # write the reviewed-later plan
    uv run python scripts/merge_synonyms.py --apply --plan p.json   # apply exactly that plan

The light LLM reads every entity of one display category at once and proposes groups of strict
synonyms (abbreviation, spelling, wording of one concept), never broader/narrower concepts,
different measures of one concept, or different doses or populations; the main model then checks
every proposed pair and only pairs it confirms are merged. The entity used by the
most relations is kept; the others are merged into it (roles moved, slug kept as a term,
merge recorded) so future extractions resolve to it.
"""
import argparse
import asyncio
import json
import sys
from pathlib import Path

from sqlalchemy import text as sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.llm.base import LLMError  # noqa: E402
from app.llm.client import get_llm_provider, get_prefill_llm_provider  # noqa: E402
from app.services.entity_merge_service import EntityMergeService  # noqa: E402

ENTITIES = """
    SELECT e.id, er.slug, coalesce(t.term, er.slug) AS name, uc.slug AS category,
           (SELECT count(*) FROM relation_role_revisions rl WHERE rl.entity_id = e.id) AS uses
    FROM entities e
    JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current
    JOIN ui_categories uc ON uc.id = er.ui_category_id
    LEFT JOIN entity_terms t ON t.entity_id = e.id AND t.is_display_name AND t.language = 'en'
    WHERE NOT e.is_merged AND NOT e.is_rejected
"""

SYSTEM = "You curate a biomedical knowledge graph. Answer with JSON only."
PROMPT = """Below are the {category} of a knowledge graph about pain (slug — English name).
Find groups of STRICT synonyms: the same concept written differently (abbreviation and full
name, spelling, word order, singular/plural, "score" or "scale" added to an instrument name).

Never group:
- a broader and a narrower concept (pain / low back pain / chronic low back pain),
- different measures or thresholds (30 % pain reduction / 50 % pain reduction),
- different versions of an instrument (FIQ / FIQR),
- a disease and its symptom, a drug and its class, different doses, routes or populations.
When unsure, leave the entities out.

Respond with JSON: {{"groups": [["<slug>", "<slug>", ...], ...]}}

{entities}"""


async def propose(rows) -> list[list[str]]:
    llm = get_prefill_llm_provider()
    by_category: dict[str, list] = {}
    for row in rows:
        by_category.setdefault(row.category, []).append(row)
    groups: list[list[str]] = []
    for category, members in sorted(by_category.items()):
        listing = "\n".join(f"- {m.slug} — {m.name}" for m in sorted(members, key=lambda m: m.slug))
        try:
            response = await llm.generate_json(
                prompt=PROMPT.format(category=category.replace("-", " "), entities=listing),
                system_prompt=SYSTEM,
                max_tokens=8000,
            )
        except LLMError as exc:
            print(f"  {category}: skipped ({exc})")
            continue
        known = {m.slug for m in members}
        found = [
            sorted(set(g) & known) for g in response.get("groups", [])
            if isinstance(g, list) and len(set(g) & known) > 1
        ]
        print(f"  {category}: {len(members)} entities, {len(found)} groups", flush=True)
        groups.extend(found)
    return groups


VERIFY_PROMPT = """Each line pairs two entities of a biomedical knowledge graph (slug — English name).
Answer "same" only when both denote exactly the same concept, so that every finding about one is
a finding about the other (abbreviation, spelling, synonym). Answer "different" when one is
broader or narrower (a drug and its class, a gene and one of its variants, a measure and a low
value of it), a different version, dose, route, formulation, enantiomer or combination, or
merely related.

Respond with JSON: {{"answers": {{"<id>": "same" | "different", ...}}}}

{pairs}"""


async def verify(merges, by_slug) -> list[tuple[str, str]]:
    """Second opinion by the main model on every proposed pair; keep only "same"."""
    pairs = "\n".join(
        f"- id {i}: {a} — {by_slug[a].name}  |  {b} — {by_slug[b].name}" for i, (a, b) in enumerate(merges)
    )
    response = await get_llm_provider().generate_json(
        prompt=VERIFY_PROMPT.format(pairs=pairs), system_prompt=SYSTEM, max_tokens=8000
    )
    answers = response.get("answers") if isinstance(response.get("answers"), dict) else {}
    kept = []
    for i, pair in enumerate(merges):
        verdict = answers.get(str(i), "different")
        print(f"  {'MERGE' if verdict == 'same' else 'keep '} {pair[0]:45s} -> {pair[1]}")
        if verdict == "same":
            kept.append(pair)
    return kept


async def main(args) -> None:
    async with AsyncSessionLocal() as db:
        rows = (await db.execute(sql(ENTITIES))).all()
        by_slug = {row.slug: row for row in rows}
        if args.plan and args.plan.exists():
            merges = [tuple(pair) for pair in json.loads(args.plan.read_text())]
            print(f"{len(merges)} merges read from {args.plan}.")
        else:
            groups = await propose(rows)
            merges = []
            for group in groups:
                keep = max(group, key=lambda slug: (by_slug[slug].uses, -len(slug)))
                merges.extend((slug, keep) for slug in group if slug != keep)
            print(f"{len(merges)} proposed merges in {len(groups)} groups; verifying each pair.")
            merges = await verify(merges, by_slug)
            print(f"{len(merges)} synonym merges confirmed.")
            if args.plan:
                args.plan.write_text(json.dumps(merges, indent=1))
                print(f"Plan written to {args.plan} (review it, then re-run with --apply --plan).")
        if not args.apply:
            print("Nothing changed. Re-run with --apply to merge (back up the database first).")
            return
        service = EntityMergeService(db)
        merged = set()
        for slug, keep in merges:
            if slug in merged or keep in merged or slug not in by_slug or keep not in by_slug:
                continue
            await service.merge_entities(by_slug[slug].id, by_slug[keep].id, preserve_source_slug_as_term=True)
            merged.add(slug)
        await db.commit()
        print(f"Merged {len(merged)} entities.")


async def run(args) -> None:
    try:
        await main(args)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--plan", type=Path, help="JSON plan: written when absent, applied as is when present")
    asyncio.run(run(parser.parse_args()))
