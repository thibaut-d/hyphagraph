"""
Attach outcome entities to the concept they measure, in the existing graph.

    uv run python scripts/normalize_outcomes.py            # dry run: list the merges
    uv run python scripts/normalize_outcomes.py --apply    # do them (back up the DB first!)

For every active entity used as a relation target/outcome whose slug only adds measurement
wording to an existing concept ("pain-intensity", "moderate-pain-relief" -> "pain"; see
app/utils/outcome_concepts.py), the measured aspect is written to each of its relations'
scope.outcome_measure, then the entity is merged into the concept (roles moved, slug kept
as a term, merge recorded) so future extractions resolve to the concept too.
"""
import argparse
import asyncio
import sys
from pathlib import Path

from sqlalchemy import text as sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal  # noqa: E402
from app.services.entity_merge_service import EntityMergeService  # noqa: E402
from app.utils.outcome_concepts import outcome_base_candidates  # noqa: E402

ACTIVE_SLUGS = """
    SELECT er.slug, e.id FROM entities e
    JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current
    WHERE NOT e.is_merged AND NOT e.is_rejected
"""
OUTCOME_ENTITIES = """
    SELECT DISTINCT er.slug, e.id FROM entities e
    JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current
    JOIN relation_role_revisions rl ON rl.entity_id = e.id AND rl.role_type IN ('target', 'outcome')
    JOIN relation_revisions rr ON rr.id = rl.relation_revision_id AND rr.is_current
    WHERE NOT e.is_merged AND NOT e.is_rejected
"""
QUALIFY = """
    UPDATE relation_revisions rr
    SET scope = jsonb_set(coalesce(rr.scope, '{}'::jsonb), '{outcome_measure}', to_jsonb(CAST(:measure AS text)))
    FROM relation_role_revisions rl
    WHERE rl.relation_revision_id = rr.id AND rr.is_current AND rl.entity_id = :entity_id
      AND rl.role_type IN ('target', 'outcome') AND (rr.scope->>'outcome_measure') IS NULL
"""


async def plan(db) -> list[tuple[str, object, str, object]]:
    active = {slug: entity_id for slug, entity_id in (await db.execute(sql(ACTIVE_SLUGS))).all()}
    merges = []
    for slug, entity_id in (await db.execute(sql(OUTCOME_ENTITIES))).all():
        existing = [c for c in outcome_base_candidates(slug) if c in active and active[c] != entity_id]
        if existing:
            target = existing[-1]  # most general existing concept
            merges.append((slug, entity_id, target, active[target]))
    return sorted(merges)


async def main(apply: bool):
    async with AsyncSessionLocal() as db:
        merges = await plan(db)
        for slug, _, target, _ in merges:
            print(f"  {slug:45s} -> {target}")
        print(f"{len(merges)} outcome entities to attach to their concept.")
        if not apply:
            print("Dry run. Re-run with --apply (back up the database first).")
            return
        service = EntityMergeService(db)
        for slug, entity_id, target, target_id in merges:
            await db.execute(sql(QUALIFY), {"measure": slug.replace("-", " "), "entity_id": entity_id})
            await service.merge_entities(entity_id, target_id, preserve_source_slug_as_term=True)
        await db.commit()
        print(f"Merged {len(merges)} entities.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true")
    asyncio.run(main(parser.parse_args().apply))
