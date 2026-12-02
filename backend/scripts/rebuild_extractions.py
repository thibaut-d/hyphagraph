"""
Rebuild the LLM-derived graph from the sources with the current extraction pipeline.

    uv run python scripts/rebuild_extractions.py            # dry run: what would change
    uv run python scripts/rebuild_extractions.py --apply    # do it (back up the DB first!)

What --apply does, in order:
  1. deletes every staged extraction and every relation whose current revision was created
     by an LLM (curated relations, created by hand, are kept);
  2. re-extracts every source that has a document, exactly like the bulk extraction job
     (build_extraction_preview: extraction -> consolidation -> validation -> staging);
  3. auto-commits the eligible items (same rule as the review queue: score >= 0.9, no flag);
  4. deletes LLM-created entities left without any relation, created before the rebuild
     and not part of a recorded merge (hand-created entities are never deleted);
  5. names entities lacking a display name (en, fr) with the light LLM.

Costs LLM credits (about one extraction per source). Nothing is sent anywhere else.
"""
import argparse
import asyncio
import json
import logging
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import text as sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal  # noqa: E402
from app.services.document_extraction_processing import build_extraction_preview  # noqa: E402
from app.llm.client import get_prefill_llm_provider  # noqa: E402
from app.services.entity_display_name_service import fill_missing_display_names  # noqa: E402
from app.services.extraction_review.auto_commit import run_auto_commit  # noqa: E402

logging.basicConfig(level=logging.WARNING, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("rebuild")

LLM_RELATIONS = """
    SELECT r.id FROM relations r
    JOIN relation_revisions rr ON rr.relation_id = r.id AND rr.is_current
    WHERE rr.created_with_llm IS NOT NULL
"""
ORPHAN_LLM_ENTITIES = """
    SELECT e.id FROM entities e
    JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current
    WHERE er.created_with_llm IS NOT NULL
      AND e.created_at < :before
      AND NOT EXISTS (SELECT 1 FROM relation_role_revisions rl WHERE rl.entity_id = e.id)
      AND NOT EXISTS (SELECT 1 FROM entity_merge_records m
                      WHERE m.source_entity_id = e.id OR m.target_entity_id = e.id)
"""
SOURCES_WITH_DOCUMENT = """
    SELECT s.id, sr.title, sr.document_text FROM sources s
    JOIN source_revisions sr ON sr.source_id = s.id AND sr.is_current
    WHERE sr.document_text IS NOT NULL AND length(sr.document_text) > 0
    ORDER BY s.created_at
"""


async def snapshot(db) -> dict:
    async def one(query, **params):
        return (await db.execute(sql(query), params)).scalar()

    return {
        "sources_with_document": await one(f"SELECT count(*) FROM ({SOURCES_WITH_DOCUMENT}) s"),
        "relations": await one("SELECT count(*) FROM relations"),
        "llm_relations": await one(f"SELECT count(*) FROM ({LLM_RELATIONS}) r"),
        "entities": await one("SELECT count(*) FROM entities"),
        "staged": await one("SELECT count(*) FROM staged_extractions"),
        "staged_pending": await one("SELECT count(*) FROM staged_extractions WHERE status = 'PENDING'"),
    }


async def extract_source(row, semaphore, results):
    async with semaphore:
        started = time.time()
        try:
            async with AsyncSessionLocal() as db:
                preview = await build_extraction_preview(db, source_id=row.id, text=row.document_text, commit=True)
            results["extracted"] += 1
            results["relations_staged"] += preview.relation_count
            print(f"  ok   {time.time() - started:5.0f}s  {preview.relation_count:3d} rel  {row.title[:70]}", flush=True)
        except Exception as exc:  # one source must not stop the rebuild
            results["failed"] += 1
            results["failures"].append({"source_id": str(row.id), "error": f"{type(exc).__name__}: {exc}"[:300]})
            print(f"  FAIL {type(exc).__name__}: {str(exc)[:120]}  {row.title[:60]}", flush=True)


async def main(args):
    async with AsyncSessionLocal() as db:
        before = await snapshot(db)
    print("Before:", json.dumps(before))
    if not args.apply:
        print("Dry run. Re-run with --apply to rebuild (back up the database first).")
        return

    rebuild_started = datetime.now(timezone.utc)
    async with AsyncSessionLocal() as db:
        deleted_staged = (await db.execute(sql("DELETE FROM staged_extractions"))).rowcount
        deleted_relations = (await db.execute(sql(f"DELETE FROM relations WHERE id IN ({LLM_RELATIONS})"))).rowcount
        await db.commit()
        rows = (await db.execute(sql(SOURCES_WITH_DOCUMENT))).all()
    print(f"Purged {deleted_staged} staged extractions and {deleted_relations} LLM relations.")
    if args.limit:
        rows = rows[: args.limit]

    results = {"extracted": 0, "failed": 0, "relations_staged": 0, "failures": []}
    print(f"Re-extracting {len(rows)} sources (concurrency {args.concurrency})...")
    semaphore = asyncio.Semaphore(args.concurrency)
    await asyncio.gather(*(extract_source(row, semaphore, results) for row in rows))

    async with AsyncSessionLocal() as db:
        committed = await run_auto_commit(db, auto_commit_threshold=0.9)
    print(f"Auto-commit: {committed.auto_committed} materialized, {committed.failed or 0} failed.")

    async with AsyncSessionLocal() as db:
        deleted_entities = (
            await db.execute(sql(f"DELETE FROM entities WHERE id IN ({ORPHAN_LLM_ENTITIES})"), {"before": rebuild_started})
        ).rowcount
        await db.commit()
        after = await snapshot(db)
    print(f"Deleted {deleted_entities} orphan LLM entities.")
    async with AsyncSessionLocal() as db:
        named = await fill_missing_display_names(db, get_prefill_llm_provider())
    print(f"Stored {named} display names.")

    report = {
        "before": before,
        "after": after,
        "purged": {"staged": deleted_staged, "relations": deleted_relations, "orphan_entities": deleted_entities},
        "extraction": results,
        "auto_commit": {"materialized": committed.auto_committed, "failed": committed.failed},
        "started_at": rebuild_started.isoformat(),
        "seconds": round((datetime.now(timezone.utc) - rebuild_started).total_seconds()),
    }
    if args.report:
        Path(args.report).write_text(json.dumps(report, indent=2))
    print(json.dumps({k: v for k, v in report.items() if k != "extraction"} | {"extraction": {k: v for k, v in results.items() if k != "failures"}}, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="really rebuild (default: dry run)")
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--limit", type=int, help="only re-extract the first N sources (testing)")
    parser.add_argument("--report", help="write a JSON report to this path")
    asyncio.run(main(parser.parse_args()))
