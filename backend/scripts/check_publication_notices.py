"""
Ask PubMed which sources were retracted
(see app/utils/publication_notices.py). No LLM; one efetch call per 200 sources, sending
PMIDs only.

    uv run python scripts/check_publication_notices.py                 # report, change nothing
    uv run python scripts/check_publication_notices.py --apply --run R # write source_metadata
    uv run python scripts/check_publication_notices.py --undo R        # restore what run R changed

Notices appear years after publication, so every current source is checked each time. On a
new retraction, publication_types and study_design are updated too, which takes the study out
of the computed readings. Expressions of concern are listed under "to_read" and never
written: some were rescinded. The previous values are kept under publication_notice_previous.
"""
import argparse
import asyncio
import json
import sys
from pathlib import Path
from xml.etree import ElementTree

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.models.source_revision import SourceRevision  # noqa: E402
from app.utils.publication_notices import KEY, RETRACTED_TYPE, concerns_from_xml, notice_from_xml  # noqa: E402

EFETCH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"
RUN = "publication_notice_run"
PREVIOUS = "publication_notice_previous"
CHANGED = (KEY, "publication_types", "study_design", RUN, PREVIOUS)


async def fetch_notices(pmids: list[str]) -> tuple[dict[str, dict], dict[str, list[str]], set[str]]:
    """Retractions, expressions of concern to read, and the PMIDs PubMed answered for."""
    notices: dict[str, dict] = {}
    concerns: dict[str, list[str]] = {}
    seen: set[str] = set()
    async with httpx.AsyncClient(timeout=90) as client:
        for i in range(0, len(pmids), 200):
            for attempt in range(4):
                try:
                    response = await client.post(
                        EFETCH, data={"db": "pubmed", "retmode": "xml", "id": ",".join(pmids[i:i + 200])}
                    )
                    response.raise_for_status()
                    articles = ElementTree.fromstring(response.content).findall("PubmedArticle")
                    break
                except (httpx.HTTPError, ElementTree.ParseError):
                    if attempt == 3:
                        raise
                    await asyncio.sleep(2 + attempt * 3)
            for article in articles:
                pmid = article.findtext("./MedlineCitation/PMID") or ""
                seen.add(pmid)
                if notice := notice_from_xml(article):
                    notices[pmid] = notice
                if found := concerns_from_xml(article):
                    concerns[pmid] = found
            await asyncio.sleep(0.4)  # NCBI: at most 3 requests per second without a key
    return notices, concerns, seen


def with_notice(metadata: dict, notice: dict, run: str | None) -> dict:
    updated = {**metadata, KEY: notice, RUN: run}
    # As text: source pages refuse metadata nested this deep (schemas/common_types.py).
    updated[PREVIOUS] = json.dumps({k: metadata[k] for k in CHANGED if k in metadata}, ensure_ascii=False)
    types = list(metadata.get("publication_types") or [])
    updated["publication_types"] = types if RETRACTED_TYPE in types else [*types, RETRACTED_TYPE]
    updated["study_design"] = "withdrawn"
    return updated


async def check(db: AsyncSession, apply: bool, run: str | None, fetch=fetch_notices) -> dict:
    """Does not commit: the caller decides, so that a rehearsal can roll back."""
    rows = (await db.execute(
        select(SourceRevision.id, SourceRevision.source_metadata).where(SourceRevision.is_current.is_(True))
    )).all()
    pmids = {row.id: str(row.source_metadata["pmid"]) for row in rows if (row.source_metadata or {}).get("pmid")}
    notices, concerns, seen = await fetch(sorted(set(pmids.values())))
    wanted = [key for key, pmid in pmids.items() if pmid in notices]
    # PubMed took a while to answer: read the rows again, locked, so that metadata changed in
    # the meantime is kept.
    revisions = (await db.execute(
        select(SourceRevision).where(SourceRevision.id.in_(wanted)).order_by(SourceRevision.id)
        .with_for_update().execution_options(populate_existing=True)
    )).scalars().all()
    new = [
        r for r in revisions
        if r.is_current and (notice := notices.get(str((r.source_metadata or {}).get("pmid"))))
        and r.source_metadata.get(KEY) != notice
    ]
    report = [
        {"source_id": str(r.source_id), "pmid": str(r.source_metadata["pmid"]), "title": r.title,
         "notice": notices[str(r.source_metadata["pmid"])]}
        for r in new
    ]
    if apply:
        for revision in new:
            notice = notices[str(revision.source_metadata["pmid"])]
            revision.source_metadata = with_notice(revision.source_metadata, notice, run)
        await db.flush()
    return {
        "checked": len(seen), "unknown_to_pubmed": sorted(set(pmids.values()) - seen),
        "without_pmid": len(rows) - len(pmids), "new": report, "to_read": concerns,
        "written": len(new) if apply else 0, "run": run,
    }


async def undo(db: AsyncSession, run: str) -> dict:
    revisions = (await db.execute(
        select(SourceRevision).where(SourceRevision.source_metadata[RUN].as_string() == run)
        .order_by(SourceRevision.id).with_for_update()
    )).scalars().all()
    for revision in revisions:
        metadata = revision.source_metadata
        revision.source_metadata = {
            **{k: v for k, v in metadata.items() if k not in CHANGED}, **json.loads(metadata[PREVIOUS]),
        }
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
            result = await (undo(db, args.undo) if args.undo else check(db, args.apply, args.run))
            await db.commit()
            print(json.dumps(result, ensure_ascii=False))
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
