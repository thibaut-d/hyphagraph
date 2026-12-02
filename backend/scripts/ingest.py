"""
Autonomous ingestion: PubMed search -> import -> extraction -> auto-commit -> names.

    uv run python scripts/ingest.py                 # dry run: what would be imported
    uv run python scripts/ingest.py --apply         # one batch (default 8 new studies)
    uv run python scripts/ingest.py --apply --batches 10 --budget 27 --per-topic 1 \
        --concurrency 4 --max-cost 80               # waves until the spend cap or the guard

Selection is rule-based, never a list to validate: one query per topic of
ingestion/topics.json, restricted to systematic reviews and meta-analyses of the last
10 years with an abstract, in humans; the least-covered topics are served first and
PubMed's relevance order decides inside a topic. Each source is tagged with its topic
(source_metadata.topic) so coverage can be measured.

Quality guard (exit code 3, the cron wrapper then pauses ingestion):
  - more than 30 % of the batch's extractions fail, or
  - fewer than 50 % of the batch's staged relations enter the graph (when >= 20 staged).
Uncertain items stay out of the graph (they remain pending), as decided.

Prints one JSON report line on stdout (the cron wrapper appends it to the log).
"""
import argparse
import asyncio
import json
import logging
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from sqlalchemy import text as sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.llm.client import get_prefill_llm_provider  # noqa: E402
from app.services.document_extraction_discovery import create_source_from_pubmed_article  # noqa: E402
from app.services.document_extraction_processing import build_extraction_preview  # noqa: E402
from app.services.entity_display_name_service import fill_missing_display_names  # noqa: E402
from app.services.extraction_review.auto_commit import run_auto_commit  # noqa: E402
from app.services.pubmed_fetcher import PubMedFetcher  # noqa: E402
from app.utils.source_quality import infer_trust_level_from_pubmed_metadata  # noqa: E402

logging.basicConfig(level=logging.WARNING, format="%(levelname)s %(name)s: %(message)s", stream=sys.stderr)
log = logging.getLogger("ingest")

# Claude list prices per million tokens (input, cache read, output); Opus 5.5. Used for the
# spend estimate only; light-model calls are counted at this rate too (conservative).
PRICE_IN, PRICE_CACHED, PRICE_OUT = 4.0, 0.20, 20.0


class SpendMeter(logging.Handler):
    """Adds up the token counts the Anthropic provider logs for every call."""

    def __init__(self):
        super().__init__(level=logging.INFO)
        self.calls = self.prompt = self.cached = self.output = 0

    def emit(self, record):
        if record.msg.startswith("Anthropic response") and len(record.args or ()) == 3:
            prompt, cached, output = record.args
            self.calls += 1
            self.prompt += prompt
            self.cached += cached
            self.output += output

    @property
    def usd(self) -> float:
        return ((self.prompt - self.cached) * PRICE_IN + self.cached * PRICE_CACHED + self.output * PRICE_OUT) / 1e6


SPEND = SpendMeter()
_provider_log = logging.getLogger("app.llm.anthropic_provider")
_provider_log.setLevel(logging.INFO)
_provider_log.addHandler(SPEND)
_provider_log.propagate = False

TOPICS_FILE = Path(__file__).resolve().parents[1] / "ingestion" / "topics.json"
BREAKER_EXIT = 3
MAX_FAILURE_RATE = 0.30
MIN_ADMISSION_RATE = 0.50
MIN_STAGED_FOR_ADMISSION_CHECK = 20

COVERAGE = """
    SELECT source_metadata->>'topic' AS topic, count(*) FROM source_revisions
    WHERE is_current AND source_metadata->>'topic' IS NOT NULL GROUP BY 1
"""
KNOWN_PMIDS = "SELECT source_metadata->>'pmid' FROM source_revisions WHERE source_metadata->>'pmid' IS NOT NULL"
BACKLOG = """
    SELECT s.id FROM sources s
    JOIN source_revisions sr ON sr.source_id = s.id AND sr.is_current
    WHERE sr.kind = 'study' AND sr.document_text IS NOT NULL AND length(trim(sr.document_text)) > 0
      AND NOT EXISTS (SELECT 1 FROM staged_extractions se WHERE se.source_id = s.id)
    ORDER BY s.created_at
"""
IMPORT_USER = "SELECT id FROM users WHERE is_superuser AND is_active ORDER BY created_at LIMIT 1"
BATCH_OUTCOME = """
    SELECT extraction_type, count(*) AS staged,
           count(*) FILTER (WHERE materialized_relation_id IS NOT NULL OR materialized_entity_id IS NOT NULL) AS committed
    FROM staged_extractions WHERE source_id = ANY(:ids) GROUP BY 1
"""


def load_topics(path: Path | None = None) -> tuple[str, list[dict]]:
    config = json.loads((path or TOPICS_FILE).read_text())
    return config["filters"], config["topics"]


async def select_new_articles(
    db, fetcher: PubMedFetcher, budget: int, per_topic: int, topics_file: Path | None = None
) -> list[tuple[dict, str]]:
    """(topic, pmid) pairs: least-covered topics first, PubMed relevance inside a topic."""
    filters, topics = load_topics(topics_file)
    coverage = dict((await db.execute(sql(COVERAGE))).all())
    known = {row[0] for row in (await db.execute(sql(KNOWN_PMIDS))).all()}
    chosen: list[tuple[dict, str]] = []
    for topic in sorted(topics, key=lambda t: (coverage.get(t["tag"], 0), t["tag"])):
        if len(chosen) >= budget:
            break
        pmids, _ = await fetcher.search_pubmed(f"{topic['query']} {filters}", max_results=60, sort="relevance")
        fresh = [p for p in pmids if p not in known][: min(per_topic, budget - len(chosen))]
        known.update(fresh)
        chosen.extend((topic, pmid) for pmid in fresh)
        await asyncio.sleep(0.4)  # NCBI etiquette
    return chosen


async def import_articles(db, fetcher: PubMedFetcher, chosen: list[tuple[dict, str]]) -> list[UUID]:
    user_id = (await db.execute(sql(IMPORT_USER))).scalar()
    source_ids: list[UUID] = []
    for topic, pmid in chosen:
        try:
            article = await fetcher.fetch_by_pmid(pmid, skip_pmc_enrichment=True)
            if not (article.abstract or article.full_text):
                continue
            source_id = await create_source_from_pubmed_article(
                db,
                article=article,
                user_id=user_id,
                trust_level=infer_trust_level_from_pubmed_metadata(
                    article.title, article.journal, article.year, article.abstract
                ),
                discovery_query=topic["query"],
                extra_metadata={"topic": topic["tag"], "imported_via": "autonomous_ingestion"},
            )
            await db.commit()
            source_ids.append(source_id)
        except Exception as exc:  # one article must not stop the batch
            await db.rollback()
            log.warning("Import of PMID %s failed: %s", pmid, exc)
        await asyncio.sleep(0.4)
    return source_ids


async def extract(source_ids: list[UUID], concurrency: int = 1) -> dict:
    results = {"extracted": 0, "failed": 0, "failures": []}
    semaphore = asyncio.Semaphore(concurrency)

    async def one(source_id):
        async with semaphore:
            await _extract_one(source_id, results)

    await asyncio.gather(*(one(source_id) for source_id in source_ids))
    return results


async def _extract_one(source_id: UUID, results: dict) -> None:
    try:
        async with AsyncSessionLocal() as db:
            text = (await db.execute(
                sql("SELECT document_text FROM source_revisions WHERE source_id = :id AND is_current"),
                {"id": source_id},
            )).scalar()
            await build_extraction_preview(db, source_id=source_id, text=text, commit=True)
        results["extracted"] += 1
    except Exception as exc:
        results["failed"] += 1
        results["failures"].append({"source_id": str(source_id), "error": f"{type(exc).__name__}: {exc}"[:200]})


def breaker(report: dict) -> list[str]:
    reasons = []
    attempted = report["extraction"]["extracted"] + report["extraction"]["failed"]
    if attempted and report["extraction"]["failed"] / attempted > MAX_FAILURE_RATE:
        reasons.append(f"extraction failure rate {report['extraction']['failed']}/{attempted}")
    relations = report["outcome"].get("relation", {"staged": 0, "committed": 0})
    if relations["staged"] >= MIN_STAGED_FOR_ADMISSION_CHECK and relations["committed"] / relations["staged"] < MIN_ADMISSION_RATE:
        reasons.append(f"relation admission {relations['committed']}/{relations['staged']}")
    return reasons


async def main(args) -> int:
    if not args.apply:
        fetcher = PubMedFetcher()
        async with AsyncSessionLocal() as db:
            chosen = await select_new_articles(db, fetcher, args.budget, args.per_topic, args.topics)
            backlog = [row[0] for row in (await db.execute(sql(BACKLOG))).all()][: args.budget]
        for topic, pmid in chosen:
            print(f"  {topic['tag']:<11} PMID {pmid}")
        print(f"{len(chosen)} new studies would be imported; {len(backlog)} already imported studies await extraction.")
        return 0

    for batch in range(1, args.batches + 1):
        report = await run_batch(args)
        report["batch"] = batch
        report["spend_usd"] = round(SPEND.usd, 2)
        print(json.dumps(report), flush=True)
        if report["breaker"]:
            return BREAKER_EXIT
        if report["imported"] == 0:
            break
        if args.max_cost and SPEND.usd >= args.max_cost:
            break
    return 0


async def run_batch(args) -> dict:
    started = time.time()
    fetcher = PubMedFetcher()
    async with AsyncSessionLocal() as db:
        chosen = await select_new_articles(db, fetcher, args.budget, args.per_topic, args.topics)
        backlog = [row[0] for row in (await db.execute(sql(BACKLOG))).all()][: args.budget]
    async with AsyncSessionLocal() as db:
        imported = await import_articles(db, fetcher, chosen)
    to_extract = list(dict.fromkeys(backlog + imported))
    extraction = await extract(to_extract, args.concurrency)
    async with AsyncSessionLocal() as db:
        committed = await run_auto_commit(db, auto_commit_threshold=0.9)
    async with AsyncSessionLocal() as db:
        try:
            named = await fill_missing_display_names(db, get_prefill_llm_provider())
        except Exception as exc:
            log.warning("Display names skipped: %s", exc)
            named = 0
    async with AsyncSessionLocal() as db:
        rows = (await db.execute(sql(BATCH_OUTCOME), {"ids": to_extract})).all() if to_extract else []
        coverage = dict((await db.execute(sql(COVERAGE))).all())

    report = {
        "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "imported": len(imported),
        "topics": sorted({topic["tag"] for topic, _ in chosen}),
        "extraction": extraction,
        "auto_committed": committed.auto_committed,
        "outcome": {str(kind.value if hasattr(kind, "value") else kind).lower(): {"staged": s, "committed": c} for kind, s, c in rows},
        "display_names": named,
        "coverage": coverage,
        "seconds": round(time.time() - started),
    }
    report["breaker"] = breaker(report)
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="really ingest (default: dry run)")
    parser.add_argument("--budget", type=int, default=8, help="new studies per batch (also caps the backlog)")
    parser.add_argument("--per-topic", type=int, default=2)
    parser.add_argument("--topics", type=Path, help="topics file (default ingestion/topics.json)")
    parser.add_argument("--concurrency", type=int, default=1, help="parallel extractions")
    parser.add_argument("--batches", type=int, default=1, help="successive batches (waves)")
    parser.add_argument("--max-cost", type=float, help="stop after the batch that crosses this spend (USD)")
    async def run(args) -> int:
        try:
            return await main(args)
        finally:
            await engine.dispose()  # open pooled connections otherwise keep the process alive

    sys.exit(asyncio.run(run(parser.parse_args())))
