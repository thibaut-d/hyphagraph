"""
Merge entities that differ only by grammatical number ("adverse-event" / "adverse-events")
or by hyphenation ("ba-duan-jin" / "baduanjin") or word order
("chronic-nonspecific-low-back-pain" / "nonspecific-chronic-low-back-pain").

    uv run python scripts/merge_number_duplicates.py            # dry run: list the merges
    uv run python scripts/merge_number_duplicates.py --apply    # do them (back up the DB first!)

The entity used by more relations is kept; the other is merged into it (roles moved, slug
kept as a term, merge recorded) so future extractions resolve to the kept one too.
"""
import argparse
import asyncio
import sys
from pathlib import Path

from sqlalchemy import text as sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal  # noqa: E402
from app.services.entity_merge_service import EntityMergeService  # noqa: E402
from app.utils.slug_number import number_variants  # noqa: E402

ACTIVE = """
    SELECT er.slug, e.id, (SELECT count(*) FROM relation_role_revisions rl WHERE rl.entity_id = e.id) AS uses
    FROM entities e JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current
    WHERE NOT e.is_merged AND NOT e.is_rejected
"""


async def plan(db) -> list[tuple[str, object, str, object]]:
    rows = {slug: (entity_id, uses) for slug, entity_id, uses in (await db.execute(sql(ACTIVE))).all()}
    merges, seen = [], set()
    unhyphenated: dict[str, list[str]] = {}
    for slug in rows:
        unhyphenated.setdefault(slug.replace("-", ""), []).append(slug)
    reordered: dict[tuple[str, ...], list[str]] = {}
    for slug in rows:
        reordered.setdefault(tuple(sorted(slug.replace("non-", "non").split("-"))), []).append(slug)
    for slug, (entity_id, uses) in sorted(rows.items()):
        spelled = [s for s in unhyphenated[slug.replace("-", "")] if s != slug]
        spelled += [s for s in reordered[tuple(sorted(slug.replace("non-", "non").split("-")))] if s != slug]
        for variant in number_variants(slug) + spelled:
            if variant not in rows or frozenset((slug, variant)) in seen:
                continue
            seen.add(frozenset((slug, variant)))
            other_id, other_uses = rows[variant]
            if (uses, variant) > (other_uses, slug):
                merges.append((variant, other_id, slug, entity_id))
            else:
                merges.append((slug, entity_id, variant, other_id))
    return merges


async def main(apply: bool):
    async with AsyncSessionLocal() as db:
        merges = await plan(db)
        for source, _, target, _ in merges:
            print(f"  {source:45s} -> {target}")
        print(f"{len(merges)} number duplicates to merge.")
        if not apply:
            print("Dry run. Re-run with --apply (back up the database first).")
            return
        service = EntityMergeService(db)
        for _, source_id, _, target_id in merges:
            await service.merge_entities(source_id, target_id, preserve_source_slug_as_term=True)
        await db.commit()
        print(f"Merged {len(merges)} entities.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true")
    asyncio.run(main(parser.parse_args().apply))
