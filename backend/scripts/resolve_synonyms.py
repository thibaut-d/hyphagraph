"""
Merge entities created since a given time into an existing strict synonym
(app/services/synonym_resolution.py). ingest.py does this after every batch; this script
is for dry runs and backfills.

    uv run python scripts/resolve_synonyms.py --since 2026-12-01            # show proposals, change nothing
    uv run python scripts/resolve_synonyms.py --since 2026-12-01 --apply    # merge (back up first)

Undo: scripts/undo_consolidation.py --run <label printed below> --confirm
"""
import argparse
import asyncio
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.llm.client import get_llm_provider, get_prefill_llm_provider  # noqa: E402
from app.llm.spend import SPEND  # noqa: E402
from app.services.synonym_resolution import resolve_new_synonyms  # noqa: E402


async def main(args) -> None:
    since = datetime.fromisoformat(args.since)
    if since.tzinfo is None:
        since = since.replace(tzinfo=timezone.utc)
    label = args.run or f"synonyms-{datetime.now(timezone.utc):%Y%m%d-%H%M}"
    try:
        async with AsyncSessionLocal() as db:
            report = await resolve_new_synonyms(
                db, since, run_label=label, propose_llm=get_prefill_llm_provider(),
                verify_llm=get_llm_provider(), apply=args.apply, max_cost=args.max_cost,
                after_slug=args.after_slug,
            )
    finally:
        await engine.dispose()
    print(json.dumps({"run": label, "applied": args.apply, **report.as_dict(), "spend_usd": round(SPEND.usd, 3)}, indent=1))
    if not args.apply:
        print("Nothing changed. Re-run with --apply to merge (back up the database first).")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--since", required=True, help="ISO date or timestamp (UTC when no zone)")
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--run", help="run label recorded on the merges (default synonyms-<UTC stamp>)")
    parser.add_argument("--after-slug", help="resume an interrupted run after this slug (slug order)")
    parser.add_argument("--max-cost", type=float, default=2.0, help="stop proposing once the spend reaches this (USD)")
    asyncio.run(main(parser.parse_args()))
