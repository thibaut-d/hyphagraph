"""
Give a display category to entities that have none (extracted as "other").

    uv run python scripts/classify_entities.py            # dry run: how many, and a sample
    uv run python scripts/classify_entities.py --apply    # classify with the light LLM

The light LLM picks one category per entity from its slug and display names. Entities it
classifies as review methodology (appraisal tools, evidence grading, search databases) are
rejected with their relations; "other" stays without a display category.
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
from app.llm.client import get_prefill_llm_provider  # noqa: E402

CATEGORIES = {
    "drug": "medication, active substance, supplement",
    "disease": "disease, disorder, syndrome, injury",
    "symptom": "sign or symptom (pain, fatigue, allodynia)",
    "biological_mechanism": "pathway, physiological or psychological process, receptor, mechanism",
    "treatment": "non-drug intervention, procedure, therapy, comparator arm (placebo, usual care)",
    "biomarker": "measurable biological indicator (lab value, gene, imaging finding)",
    "population": "group of people (age group, patients with X, sex)",
    "outcome": "measured result or endpoint (quality of life, disability, adherence, cost)",
    "anatomical_structure": "body part: organ, tissue, brain region, nerve, muscle, joint",
    "measurement_instrument": "questionnaire, scale, score, test or device used to measure or diagnose",
    "methodology": "the review's own methods: risk-of-bias or appraisal tool, evidence grading, search database, statistical method",
    "other": "none of the above",
}
UI_SLUG = {c: c.replace("_", "-") + "s" for c in CATEGORIES if c not in {"methodology", "other"}}

SYSTEM = "You classify entities of a biomedical knowledge graph about pain. Answer with JSON only."
PROMPT = """Categories:
{categories}

Classify each entity (slug, then its English name). Respond with JSON:
{{"categories": {{"<slug>": "<category>", ...}}}}

Entities:
{entities}"""

UNCATEGORISED = """
    SELECT e.id, er.slug, coalesce(t.term, er.slug) FROM entities e
    JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current
    LEFT JOIN entity_terms t ON t.entity_id = e.id AND t.is_display_name AND t.language = 'en'
    WHERE NOT e.is_merged AND NOT e.is_rejected AND er.ui_category_id IS NULL
    ORDER BY er.slug
"""


async def classify(rows, batch_size: int) -> dict[str, str]:
    llm = get_prefill_llm_provider()
    listing = "\n".join(f"- {name}: {desc}" for name, desc in CATEGORIES.items())
    result: dict[str, str] = {}
    for start in range(0, len(rows), batch_size):
        batch = rows[start:start + batch_size]
        entities = "\n".join(f"- {slug} — {json.dumps(name)}" for _, slug, name in batch)
        try:
            response = await llm.generate_json(
                prompt=PROMPT.format(categories=listing, entities=entities), system_prompt=SYSTEM, max_tokens=4000
            )
        except LLMError as exc:
            print(f"  batch skipped: {exc}")
            continue
        answers = response.get("categories") if isinstance(response.get("categories"), dict) else {}
        result.update({slug: c for slug, c in answers.items() if c in CATEGORIES})
        print(f"  {min(start + batch_size, len(rows))}/{len(rows)}", flush=True)
    return result


async def main(args) -> None:
    async with AsyncSessionLocal() as db:
        rows = (await db.execute(sql(UNCATEGORISED))).all()
        if args.limit:
            rows = rows[: args.limit]
        print(f"{len(rows)} entities without a display category.")
        if not args.apply:
            print("Dry run. Re-run with --apply to classify them (light LLM, a few cents).")
            return
        if args.plan and args.plan.exists():
            categories = json.loads(args.plan.read_text())
            print(f"Categories read from {args.plan}.")
        else:
            categories = await classify(rows, args.batch_size)
            if args.plan:
                args.plan.write_text(json.dumps(categories, indent=1, sort_keys=True))
        ui_ids = dict((await db.execute(sql("SELECT slug, id FROM ui_categories"))).all())
        counts: dict[str, int] = {}
        methodology = []
        for entity_id, slug, _ in rows:
            category = categories.get(slug)
            if not category:
                continue
            counts[category] = counts.get(category, 0) + 1
            if category == "methodology":
                methodology.append(entity_id)
            elif category in UI_SLUG and UI_SLUG[category] in ui_ids:
                await db.execute(
                    sql("UPDATE entity_revisions SET ui_category_id = :ui WHERE entity_id = :id AND is_current"),
                    {"ui": ui_ids[UI_SLUG[category]], "id": entity_id},
                )
        if methodology:
            await db.execute(
                sql("""UPDATE relations SET is_rejected = true WHERE id IN (
                        SELECT rr.relation_id FROM relation_revisions rr
                        JOIN relation_role_revisions rl ON rl.relation_revision_id = rr.id
                        WHERE rr.is_current AND rl.entity_id = ANY(:ids))"""),
                {"ids": methodology},
            )
            await db.execute(sql("UPDATE entities SET is_rejected = true WHERE id = ANY(:ids)"), {"ids": methodology})
        await db.commit()
        print("Classified:", json.dumps(dict(sorted(counts.items(), key=lambda kv: -kv[1]))))
        if args.show_methodology:
            print("Methodology:", ", ".join(slug for entity_id, slug, _ in rows if entity_id in set(methodology)))


async def run(args) -> None:
    try:
        await main(args)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--limit", type=int)
    parser.add_argument("--batch-size", type=int, default=80)
    parser.add_argument("--show-methodology", action="store_true")
    parser.add_argument("--plan", type=Path, help="JSON slug->category: written when absent, applied as is when present")
    asyncio.run(run(parser.parse_args()))
