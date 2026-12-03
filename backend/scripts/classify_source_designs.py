"""
Record each PubMed source's study design from its publication types (see
app/utils/study_design.py). No LLM; one PubMed esummary call per 150 sources.

    uv run python scripts/classify_source_designs.py                 # report, change nothing
    uv run python scripts/classify_source_designs.py --apply --run R # write source_metadata
    uv run python scripts/classify_source_designs.py --undo R        # remove what run R wrote

Only current source revisions with a PMID and no study_design are touched. The keys
publication_types, study_design and study_design_run are added to source_metadata in
place (enrichment, no new revision); --undo removes them where study_design_run == R.
"""
import argparse
import asyncio
import sys
from collections import Counter
from pathlib import Path

import httpx
from sqlalchemy import select
from sqlalchemy.orm.attributes import flag_modified

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.models.source_revision import SourceRevision  # noqa: E402
from app.utils.study_design import design_from_publication_types  # noqa: E402

ESUMMARY = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"
KEYS = ("publication_types", "study_design", "study_design_run")


async def publication_types(pmids: list[str]) -> dict[str, list[str]]:
    found: dict[str, list[str]] = {}
    async with httpx.AsyncClient(timeout=60) as client:
        for i in range(0, len(pmids), 150):
            chunk = pmids[i:i + 150]
            for attempt in range(4):
                try:
                    response = await client.get(
                        ESUMMARY, params={"db": "pubmed", "retmode": "json", "id": ",".join(chunk)}
                    )
                    response.raise_for_status()
                    break
                except httpx.HTTPError:
                    if attempt == 3:
                        raise
                    await asyncio.sleep(2 + attempt * 3)
            result = response.json()["result"]
            for uid in result.get("uids", []):
                found[uid] = result[uid].get("pubtype") or []
            await asyncio.sleep(0.4)  # NCBI: at most 3 requests per second without a key
    return found


async def classify(apply: bool, run: str | None, refresh: str | None = None) -> dict:
    async with AsyncSessionLocal() as db:
        revisions = (await db.execute(
            select(SourceRevision).where(SourceRevision.is_current.is_(True))
        )).scalars().all()
        todo = [
            r for r in revisions
            if (r.source_metadata or {}).get("pmid") and not (r.source_metadata or {}).get("study_design")
        ]
        if refresh:
            todo = [r for r in revisions if (r.source_metadata or {}).get("study_design_run") == refresh]
        types = await publication_types(sorted({str(r.source_metadata["pmid"]) for r in todo}))
        designs: Counter = Counter()
        for revision in todo:
            pubtypes = types.get(str(revision.source_metadata["pmid"]))
            design = design_from_publication_types(pubtypes, revision.title)
            designs[design or "unknown"] += 1
            if apply and design:
                revision.source_metadata = {
                    **revision.source_metadata,
                    "publication_types": pubtypes,
                    "study_design": design,
                    "study_design_run": run,
                }
                flag_modified(revision, "source_metadata")
        if apply:
            await db.commit()
        return {"candidates": len(todo), "designs": dict(designs), "applied": apply, "run": run}


async def undo(run: str) -> dict:
    async with AsyncSessionLocal() as db:
        revisions = (await db.execute(select(SourceRevision))).scalars().all()
        undone = 0
        for revision in revisions:
            if (revision.source_metadata or {}).get("study_design_run") == run:
                revision.source_metadata = {k: v for k, v in revision.source_metadata.items() if k not in KEYS}
                flag_modified(revision, "source_metadata")
                undone += 1
        await db.commit()
        return {"undone": undone, "run": run}


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--run")
    parser.add_argument("--undo", metavar="RUN")
    parser.add_argument("--refresh", metavar="RUN", help="re-classify what run RUN wrote")
    args = parser.parse_args()
    if args.apply and not args.run:
        parser.error("--apply needs --run")
    try:
        print(await (undo(args.undo) if args.undo else classify(args.apply, args.run, args.refresh)))
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
