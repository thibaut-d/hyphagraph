"""
Remove from the graph what extraction rules now exclude, in the existing data.

    uv run python scripts/clean_graph.py            # dry run: what would change
    uv run python scripts/clean_graph.py --apply    # do it (back up the database first!)

  1. review methodology (risk-of-bias tools, evidence grading, search databases): relations
     naming it are rejected and the entities rejected;
  2. relations whose agent is a generic bucket ("intervention", "other-psychotherapy"):
     rejected;
  3. veterinary clinical studies (a population of dogs, cats or horses, outside the scope of
     a human pain platform): the sources are deleted with their extractions. Preclinical
     mechanism studies (rodents, animal models) stay; their population marks them.

Rejection is reversible (relations.is_rejected / entities.is_rejected); deletion is not.
"""
import argparse
import asyncio
import sys
from pathlib import Path

from sqlalchemy import text as sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.services.extraction_semantic_normalizer import (  # noqa: E402
    _VAGUE_TREATMENT_BUCKET_PATTERN,
    REVIEW_METHODOLOGY_PATTERN,
)

ACTIVE_ENTITIES = """
    SELECT e.id, er.slug FROM entities e JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current
    WHERE NOT e.is_merged AND NOT e.is_rejected
"""
RELATIONS_WITH = """
    SELECT DISTINCT r.id FROM relations r
    JOIN relation_revisions rr ON rr.relation_id = r.id AND rr.is_current
    JOIN relation_role_revisions rl ON rl.relation_revision_id = rr.id
    WHERE NOT r.is_rejected AND rl.entity_id = ANY(:ids) AND (CAST(:role AS text) IS NULL OR rl.role_type = :role)
"""
VETERINARY_SOURCES = """
    SELECT DISTINCT r.source_id, sr.title FROM relations r
    JOIN source_revisions sr ON sr.source_id = r.source_id AND sr.is_current
    JOIN relation_revisions rr ON rr.relation_id = r.id AND rr.is_current
    JOIN relation_role_revisions rl ON rl.relation_revision_id = rr.id AND rl.role_type IN ('population', 'condition')
    JOIN entity_revisions er ON er.entity_id = rl.entity_id AND er.is_current
    WHERE er.slug ~ '(^|-)(dogs?|canine|cats?|feline|horses?|equine)(-|$)'
"""


async def main(apply: bool) -> None:
    async with AsyncSessionLocal() as db:
        entities = (await db.execute(sql(ACTIVE_ENTITIES))).all()
        methodology = [(i, s) for i, s in entities if REVIEW_METHODOLOGY_PATTERN.search(s)]
        buckets = [(i, s) for i, s in entities if _VAGUE_TREATMENT_BUCKET_PATTERN.match(s)]
        method_relations = (await db.execute(sql(RELATIONS_WITH), {"ids": [i for i, _ in methodology], "role": None})).scalars().all()
        bucket_relations = (await db.execute(sql(RELATIONS_WITH), {"ids": [i for i, _ in buckets], "role": "agent"})).scalars().all()
        veterinary = (await db.execute(sql(VETERINARY_SOURCES))).all()

        print(f"1. Methodology entities ({len(methodology)}): {', '.join(sorted(s for _, s in methodology))}")
        print(f"   -> {len(method_relations)} relations rejected")
        print(f"2. Bucket agents ({len(buckets)}): {', '.join(sorted(s for _, s in buckets))}")
        print(f"   -> {len(bucket_relations)} relations rejected")
        print(f"3. Veterinary sources ({len(veterinary)}):")
        for _, title in veterinary:
            print(f"   - {title[:100]}")
        if not apply:
            print("Dry run. Re-run with --apply (back up the database first).")
            return

        rejected = list({*method_relations, *bucket_relations})
        if rejected:
            await db.execute(sql("UPDATE relations SET is_rejected = true WHERE id = ANY(:ids)"), {"ids": rejected})
        if methodology:
            await db.execute(sql("UPDATE entities SET is_rejected = true WHERE id = ANY(:ids)"), {"ids": [i for i, _ in methodology]})
        if veterinary:
            await db.execute(sql("DELETE FROM sources WHERE id = ANY(:ids)"), {"ids": [i for i, _ in veterinary]})
        await db.commit()
        print(f"Rejected {len(rejected)} relations and {len(methodology)} entities; deleted {len(veterinary)} sources.")


async def run(apply: bool) -> None:
    try:
        await main(apply)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true")
    asyncio.run(run(parser.parse_args().apply))
