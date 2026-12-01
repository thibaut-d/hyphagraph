"""
Extraction quality benchmark: record real LLM answers once, replay them through the
current post-processing (normalisation, validation, de-duplication) for free.

    # record (calls the configured LLM, costs credits; nothing is written to the DB)
    uv run python scripts/eval_extraction.py record --out /tmp/eval --limit 49
    # replay the recorded answers through the current code and print metrics
    uv run python scripts/eval_extraction.py replay --out /tmp/eval --label after

Sources = those that already have staged extractions (or --source-ids).
"""
import argparse
import asyncio
import collections
import contextvars
import json
import logging
import re
import sys
import time
import traceback
from pathlib import Path

from sqlalchemy import text as sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal  # noqa: E402
from app.llm import client as llm_client  # noqa: E402
from app.llm.base import LLMProvider, LLMResponse  # noqa: E402
from app.services import batch_extraction_orchestrator as orchestrator_module  # noqa: E402
from app.services.extraction_service import ExtractionService  # noqa: E402

logging.disable(logging.CRITICAL)

CORE_ROLES = ("agent", "target", "outcome", "condition", "measured_by", "biomarker")
WRAPPER_RE = re.compile(r"(^|-)(patients?|individuals?|people|adults?|subjects|participants|women|men)(-|$)")


USAGE = collections.Counter()


def _count_usage():
    """Count tokens at the concrete providers (the configured one may be a fallback chain)."""
    from app.llm.anthropic_provider import AnthropicProvider
    from app.llm.openai_provider import OpenAIProvider

    for klass in (AnthropicProvider, OpenAIProvider):
        original = klass.generate

        async def counting(self, *a, _original=original, **k):
            response = await _original(self, *a, **k)
            USAGE[f"{self.get_model_name()}:input"] += response.usage.get("prompt_tokens", 0)
            USAGE[f"{self.get_model_name()}:output"] += response.usage.get("completion_tokens", 0)
            return response

        klass.generate = counting


class RecordingProvider(LLMProvider):
    """Wraps the real provider and keeps every raw JSON answer, in call order."""

    def __init__(self, inner: LLMProvider):
        self.inner = inner
        self.provider_name = inner.provider_name
        self.calls: list[dict] = []

    async def generate(self, *args, **kwargs) -> LLMResponse:
        return await self.inner.generate(*args, **kwargs)

    async def generate_json(self, *args, **kwargs):
        result = await self.inner.generate_json(*args, **kwargs)
        self.calls.append(result)
        return result

    def is_available(self) -> bool:
        return True

    def get_model_name(self) -> str:
        return self.inner.get_model_name()


class ReplayProvider(LLMProvider):
    """Returns recorded answers in order; extra calls get an empty extraction."""

    provider_name = "replay"

    def __init__(self, calls: list[dict], model: str):
        self.calls = list(calls)
        self.model = model

    async def generate(self, *args, **kwargs) -> LLMResponse:
        raise NotImplementedError

    async def generate_json(self, *args, **kwargs):
        return self.calls.pop(0) if self.calls else {"entities": [], "relations": []}

    def is_available(self) -> bool:
        return True

    def get_model_name(self) -> str:
        return self.model


async def load_sources(source_ids: list[str] | None, limit: int):
    async with AsyncSessionLocal() as db:
        if source_ids:
            where, params = "s.id = any(:ids)", {"ids": source_ids}
        else:
            where, params = "s.id in (select distinct source_id from staged_extractions)", {}
        rows = (await db.execute(sql(
            f"select s.id::text id, sr.title, sr.document_text from sources s "
            f"join source_revisions sr on sr.source_id = s.id and sr.is_current "
            f"where {where} and sr.document_text is not null order by s.id limit :limit"
        ), {**params, "limit": limit})).all()
    return rows


# The extraction engine fetches its LLM through get_llm_provider(); route that to the
# recorder / replayer of the source being processed (several sources run concurrently).
_CURRENT_PROVIDER: contextvars.ContextVar[LLMProvider] = contextvars.ContextVar("provider")
orchestrator_module.get_llm_provider = lambda: _CURRENT_PROVIDER.get()


async def extract(row, provider: LLMProvider):
    token = _CURRENT_PROVIDER.set(provider)
    try:
        async with AsyncSessionLocal() as db:
            service = ExtractionService(db=db)
            entities, relations, entity_results, relation_results = (
                await service.extract_batch_with_validation_results(row.document_text)
            )
    finally:
        _CURRENT_PROVIDER.reset(token)
    return entities, relations, entity_results, relation_results


def summarise(results: dict) -> dict:
    """results: source_id -> (entities, relations, entity_results, relation_results)."""
    m = collections.Counter()
    flags = collections.Counter()
    claim_patterns = collections.defaultdict(set)
    for source_id, (entities, relations, eres, rres) in results.items():
        m["sources"] += 1
        m["entities"] += len(entities)
        m["relations"] += len(relations)
        m["entities_eligible"] += sum(r.validation_score >= 0.9 and not r.flags for r in eres)
        m["relations_eligible"] += sum(r.validation_score >= 0.9 and not r.flags for r in rres)
        m["population_wrapper_entities"] += sum(bool(WRAPPER_RE.search(e.slug)) for e in entities)
        m["relations_other"] += sum(r.relation_type == "other" for r in relations)
        m["relations_non_finding"] += sum(
            bool(r.evidence_context and r.evidence_context.statement_kind != "finding") for r in relations
        )
        keys = collections.Counter()
        for relation, result in zip(relations, rres):
            for f in result.flags:
                flags[f.split(":")[0]] += 1
            core = tuple(sorted((x.role_type, x.entity_slug) for x in relation.roles if x.role_type in CORE_ROLES))
            polarity = relation.evidence_context.finding_polarity if relation.evidence_context else None
            keys[(relation.relation_type, core, polarity)] += 1
            agents = [x.entity_slug for x in relation.roles if x.role_type == "agent"]
            others = [x for x in relation.roles if x.role_type != "agent" and x.role_type in CORE_ROLES]
            for agent in agents:
                for other in others:
                    claim_patterns[(agent, other.entity_slug)].add((relation.relation_type, other.role_type))
        m["duplicate_claims"] += sum(n - 1 for n in keys.values() if n > 1)
        m["population_roles"] += sum(x.role_type == "population" for r in relations for x in r.roles)
        m["multi_target_relations"] += sum(
            sum(x.role_type == "target" for x in r.roles) > 1 for r in relations
        )
    m["agent_pairs"] = len(claim_patterns)
    m["agent_pairs_inconsistent"] = sum(len(v) > 1 for v in claim_patterns.values())
    out = dict(m)
    out["relation_admission_rate"] = round(m["relations_eligible"] / m["relations"], 3) if m["relations"] else None
    out["flags"] = dict(flags.most_common())
    return out


async def run(args):
    out = Path(args.out)
    raw_dir = out / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)
    rows = await load_sources(args.source_ids, args.limit)
    semaphore = asyncio.Semaphore(args.concurrency)
    results, failures = {}, {}
    if args.mode == "record":
        _count_usage()
    started = time.time()

    async def one(row):
        async with semaphore:
            raw_file = raw_dir / f"{row.id}.json"
            try:
                if args.mode == "record":
                    if raw_file.exists() and not args.force:
                        return
                    provider = RecordingProvider(llm_client.get_llm_provider())
                    try:
                        res = await extract(row, provider)
                    finally:
                        # Keep the answers even when post-processing fails: replay them later.
                        if provider.calls:
                            raw_file.write_text(
                                json.dumps({"model": provider.get_model_name(), "calls": provider.calls})
                            )
                else:
                    if not raw_file.exists():
                        return
                    data = json.loads(raw_file.read_text())
                    res = await extract(row, ReplayProvider(data["calls"], data["model"]))
                results[row.id] = res
                print(f"  {row.title[:70]!r}: {len(res[1])} relations", flush=True)
            except Exception as e:  # keep going; report at the end
                failures[row.id] = f"{type(e).__name__}: {str(e)[:200]}"
                (out / f"failure-{row.id}.txt").write_text(traceback.format_exc())
                print(f"  FAILED {row.id}: {type(e).__name__}: {e}", flush=True)

    await asyncio.gather(*(one(row) for row in rows))
    summary = summarise(results)
    summary["sources_failed"] = len(failures)
    summary["failures"] = failures
    if USAGE:
        summary["usage_tokens"] = dict(USAGE)
    summary["seconds"] = round(time.time() - started)
    label = args.label or args.mode
    (out / f"summary-{label}.json").write_text(json.dumps(summary, indent=2))
    print(json.dumps(summary, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("mode", choices=["record", "replay"])
    parser.add_argument("--out", default="/tmp/eval")
    parser.add_argument("--label")
    parser.add_argument("--limit", type=int, default=49)
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--source-ids", nargs="*")
    parser.add_argument("--force", action="store_true", help="re-record sources already recorded")
    asyncio.run(run(parser.parse_args()))


if __name__ == "__main__":
    main()
