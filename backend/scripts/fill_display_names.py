"""
Give entities lacking a display name one per interface language (en, fr), using the light LLM.

    uv run python scripts/fill_display_names.py              # dry run: how many are missing
    uv run python scripts/fill_display_names.py --apply      # name them (costs a few LLM calls)

Existing display names are never changed.
"""
import argparse
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal  # noqa: E402
from app.llm.client import get_prefill_llm_provider  # noqa: E402
from app.services.entity_display_name_service import (  # noqa: E402
    INTERFACE_LANGUAGES,
    _entities_missing_names,
    fill_missing_display_names,
)


async def main(args):
    async with AsyncSessionLocal() as db:
        missing = await _entities_missing_names(db, INTERFACE_LANGUAGES, args.limit)
        print(f"{len(missing)} entities lack a display name in {', '.join(INTERFACE_LANGUAGES)}.")
        if not args.apply:
            print("Dry run. Re-run with --apply to name them.")
            return
        stored = await fill_missing_display_names(db, get_prefill_llm_provider(), limit=args.limit)
        print(f"Stored {stored} display names.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--limit", type=int)
    asyncio.run(main(parser.parse_args()))
