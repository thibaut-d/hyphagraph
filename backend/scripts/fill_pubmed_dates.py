"""
Record the day each PubMed source entered PubMed (see app/utils/pubmed_dates.py).
No LLM; one PubMed esummary call per 200 sources, sending PMIDs only.

    uv run python scripts/fill_pubmed_dates.py                 # report, change nothing
    uv run python scripts/fill_pubmed_dates.py --apply --run R # write source_metadata
    uv run python scripts/fill_pubmed_dates.py --undo R        # remove what run R wrote

Only current source revisions with a PMID and no pubmed_date are touched. The keys
pubmed_date and pubmed_date_run are added to source_metadata in place (enrichment, no new
revision, as scripts/classify_source_designs.py); --undo removes them where
pubmed_date_run == R. Sources PubMed gives no date for are listed, never guessed.
"""
import argparse
import asyncio
import json
import sys
from pathlib import Path

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.models.source_revision import SourceRevision  # noqa: E402
from app.utils.pubmed_dates import KEY, pubmed_date_from_summary  # noqa: E402

ESUMMARY = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"
RUN = "pubmed_date_run"


async def fetch_dates(pmids: list[str]) -> dict[str, str]:
    found: dict[str, str] = {}
    async with httpx.AsyncClient(timeout=60) as client:
        for i in range(0, len(pmids), 200):
            chunk = pmids[i:i + 200]
            for attempt in range(4):
                try:
                    response = await client.post(
                        ESUMMARY, data={"db": "pubmed", "retmode": "json", "id": ",".join(chunk)}
                    )
                    response.raise_for_status()
                    result = response.json()["result"]
                    break
                except (httpx.HTTPError, ValueError, KeyError):
                    if attempt == 3:
                        raise
                    await asyncio.sleep(2 + attempt * 3)
            for uid in result.get("uids", []):
                found_date = pubmed_date_from_summary(result[uid])
                if found_date:
                    found[uid] = found_date
            await asyncio.sleep(0.4)  # NCBI: at most 3 requests per second without a key
    return found


def missing_date(metadata: dict | None) -> bool:
    return bool((metadata or {}).get("pmid")) and not (metadata or {}).get(KEY)


async def fill(db: AsyncSession, apply: bool, run: str | None, fetch=fetch_dates) -> dict:
    """Does not commit: the caller decides, so that a rehearsal can roll back."""
    rows = (await db.execute(
        select(SourceRevision.id, SourceRevision.source_metadata).where(SourceRevision.is_current.is_(True))
    )).all()
    todo = {row.id: str(row.source_metadata["pmid"]) for row in rows if missing_date(row.source_metadata)}
    dates = await fetch(sorted(set(todo.values())))
    written = 0
    if apply:
        # PubMed took a while to answer: read the rows again, locked, so that metadata
        # changed in the meantime is kept.
        revisions = (await db.execute(
            select(SourceRevision)
            .where(SourceRevision.id.in_([key for key, pmid in todo.items() if pmid in dates]))
            .order_by(SourceRevision.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )).scalars().all()
        for revision in revisions:
            if revision.is_current and missing_date(revision.source_metadata):
                pmid = str(revision.source_metadata["pmid"])
                if pmid not in dates:
                    continue
                revision.source_metadata = {**revision.source_metadata, KEY: dates[pmid], RUN: run}
                written += 1
        await db.flush()
    return {
        "candidates": len(todo), "dated": sum(pmid in dates for pmid in todo.values()),
        "without_date": sorted({pmid for pmid in todo.values() if pmid not in dates}),
        "written": written, "run": run,
    }


async def undo(db: AsyncSession, run: str) -> dict:
    revisions = (await db.execute(
        select(SourceRevision)
        .where(SourceRevision.source_metadata[RUN].as_string() == run)
        .order_by(SourceRevision.id)
        .with_for_update()
    )).scalars().all()
    for revision in revisions:
        revision.source_metadata = {k: v for k, v in revision.source_metadata.items() if k not in (KEY, RUN)}
    await db.flush()
    return {"undone": len(revisions), "run": run}


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--run")
    parser.add_argument("--undo", metavar="RUN")
    args = parser.parse_args()
    if args.apply and not args.run:
        parser.error("--apply needs --run")
    try:
        async with AsyncSessionLocal() as db:
            result = await (undo(db, args.undo) if args.undo else fill(db, args.apply, args.run))
            await db.commit()
            print(json.dumps(result))
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
