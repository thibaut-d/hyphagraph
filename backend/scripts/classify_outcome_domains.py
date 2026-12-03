"""
Link outcome entities to the outcome domain grid (TODO-outcome-domains.md, DOM-2).

    uv run python scripts/classify_outcome_domains.py --plan domains.json            # classify, change nothing
    uv run python scripts/classify_outcome_domains.py --apply domains.json --run R   # apply a reviewed plan
    uv run python scripts/classify_outcome_domains.py --plan new.json --skip-plan old.json

Candidates: active entities used as the target of current "treats" relations that have
no active domain link and are not in a skipped plan, most used first. The light model
proposes a domain and link type (aspect / instrument), a composite (covers 2+ domains)
or none (a condition, biomarker, cost...); the main model checks every proposal and only
confirmed ones are applied. Undo: scripts/undo_consolidation.py --run R --confirm.
"""
import argparse
import asyncio
import json
import sys
from collections import Counter
from pathlib import Path

from sqlalchemy import text as sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.llm.base import LLMError  # noqa: E402
from app.llm.client import get_llm_provider, get_prefill_llm_provider  # noqa: E402
from app.llm.spend import SPEND  # noqa: E402
from app.services.outcome_domain_service import (  # noqa: E402
    OutcomeDomainConflict,
    OutcomeDomainService,
    load_grid,
)

SYSTEM = "You curate a biomedical knowledge graph about pain. Answer with JSON only."

CANDIDATES = """
    SELECT e.id, er.slug, coalesce(t.term, replace(er.slug, '-', ' ')) AS name,
           er.summary ->> 'en' AS summary, uc.slug AS category, count(*) AS uses
    FROM relation_revisions rv
    JOIN relation_role_revisions rl ON rl.relation_revision_id = rv.id AND rl.role_type = 'target'
    JOIN entities e ON e.id = rl.entity_id AND NOT e.is_merged AND NOT e.is_rejected
    JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current
    LEFT JOIN ui_categories uc ON uc.id = er.ui_category_id
    LEFT JOIN entity_terms t ON t.entity_id = e.id AND t.is_display_name AND t.language = 'en'
    WHERE rv.is_current AND rv.kind = 'treats'
      AND NOT EXISTS (SELECT 1 FROM entity_outcome_domains d WHERE d.entity_id = e.id AND d.is_active)
    GROUP BY e.id, er.slug, t.term, er.summary, uc.slug
    ORDER BY count(*) DESC, er.slug
"""

PROPOSE_PROMPT = """These entities appear as the OUTCOME of treatment findings ("X treats <outcome>").
Classify each into the outcome domain grid below (OMERACT fibromyalgia / IMMPACT chronic pain).

Domains:
{grid}

For each entity answer ONE of:
- {{"domain": "<key>", "link": "aspect"}}: a facet or symptom of that single domain
  (sleep quality -> sleep; pain intensity -> pain; depressive symptoms -> depression);
- {{"domain": "<key>", "link": "instrument"}}: a questionnaire, test, score or threshold measuring
  that single domain (PSQI -> sleep; 30 % pain reduction -> pain; six-minute walk test ->
  physical_function; SF-36 physical component -> physical_function; PGIC -> global_impression);
- {{"covers": ["<key>", "<key>", ...]}}: a COMPOSITE measuring two or more domains at once
  (FIQ / FIQR, "fibromyalgia symptoms", quality of life, SF-36 total, health status);
- {{"none": "<short reason>"}}: not an outcome of the grid: a disease or condition as such
  (low back pain, migraine, fibromyalgia), a biomarker or mechanism, a cost, a behaviour, or unclear.
Use a subdomain (depression, anxiety) when it fits, its parent (emotional_function) otherwise.
When unsure, answer none.

Respond with JSON: {{"answers": {{"<id>": <answer>, ...}}}}

{entities}"""

VERIFY_PROMPT = """Each line proposes how an outcome of treatment findings is classified in an outcome
domain grid (OMERACT fibromyalgia / IMMPACT chronic pain). Domains: {keys}.
"aspect" / "instrument" means every finding on this outcome is a finding in that one domain;
"covers" means a composite measuring all the listed domains at once (counted in none).

Answer "confirm" only if the classification is right. Answer "reject" if the outcome belongs to a
different domain, is a composite classified as a single domain (or the reverse), is a disease,
biomarker or mechanism rather than an outcome, or if you are unsure.

Respond with JSON: {{"answers": {{"<id>": "confirm" | "reject", ...}}}}

{lines}"""


def grid_text() -> str:
    lines = []
    for d in load_grid().values():
        parent = f" (subdomain of {d.parent})" if d.parent else ""
        lines.append(f"- {d.key}: {d.labels['en']}{parent}")
    return "\n".join(lines)


def parse_answer(answer) -> dict | None:
    """Normalise one proposal; None when it is not usable (treated as no decision)."""
    grid = load_grid()
    if not isinstance(answer, dict):
        return None
    if "none" in answer:
        return {"decision": "none", "reason": str(answer.get("none"))[:200]}
    if isinstance(answer.get("covers"), list):
        keys = sorted({k for k in answer["covers"] if k in grid})
        return {"decision": "covers", "domains": keys} if len(keys) >= 2 else None
    if answer.get("domain") in grid and answer.get("link") in {"aspect", "instrument"}:
        return {"decision": answer["link"], "domains": [answer["domain"]]}
    return None


def describe(entry) -> str:
    """The decision as applied (a reviewed plan may change the proposal), else the proposal."""
    kind = entry["final"] if entry.get("final") in {"aspect", "instrument", "covers"} else entry["proposed"]
    if kind == "covers":
        return f"covers {', '.join(entry['domains'])}"
    return f"{kind} of {entry['domains'][0]}"


async def classify(batch, semaphore) -> dict[str, dict]:
    lines = []
    for i, row in enumerate(batch):
        summary = f" Summary: {row.summary[:200]}" if row.summary else ""
        lines.append(f"- id {i}: {row.slug} — {row.name} [{row.category or 'uncategorised'}].{summary}")
    async with semaphore:
        try:
            response = await get_prefill_llm_provider().generate_json(
                prompt=PROPOSE_PROMPT.format(grid=grid_text(), entities="\n".join(lines)),
                system_prompt=SYSTEM, max_tokens=6000,
            )
        except LLMError as exc:
            print(f"  batch skipped ({exc})", flush=True)
            return {}
    answers = response.get("answers") if isinstance(response.get("answers"), dict) else {}
    out = {}
    for i, row in enumerate(batch):
        parsed = parse_answer(answers.get(str(i)))
        if parsed:
            out[row.slug] = parsed
    return out


async def verify(batch, semaphore) -> dict[str, str]:
    lines = [f"- id {i}: {e['slug']} — {e['name']}: {describe(e)}" for i, e in enumerate(batch)]
    async with semaphore:
        try:
            response = await get_llm_provider().generate_json(
                prompt=VERIFY_PROMPT.format(keys=", ".join(load_grid()), lines="\n".join(lines)),
                system_prompt=SYSTEM, max_tokens=4000,
            )
        except LLMError as exc:
            print(f"  verification batch skipped ({exc})", flush=True)
            return {}
    answers = response.get("answers") if isinstance(response.get("answers"), dict) else {}
    return {e["slug"]: answers.get(str(i), "reject") for i, e in enumerate(batch)}


def chunks(items, size):
    return [items[i:i + size] for i in range(0, len(items), size)]


async def plan(args) -> None:
    async with AsyncSessionLocal() as db:
        rows = (await db.execute(sql(CANDIDATES))).all()
    if args.skip_plan:
        seen = {e["slug"] for p in args.skip_plan for e in json.loads(p.read_text())["entries"]}
        rows = [r for r in rows if r.slug not in seen]
    if args.limit:
        rows = rows[: args.limit]
    print(f"{len(rows)} outcome entities to classify.", flush=True)

    semaphore = asyncio.Semaphore(args.concurrency)
    decisions: dict[str, dict] = {}
    for wave in chunks(chunks(rows, args.batch), args.concurrency):
        if args.max_cost and SPEND.usd >= args.max_cost:
            print(f"Spend cap reached (${SPEND.usd:.2f}); stopping classification.", flush=True)
            break
        for result in await asyncio.gather(*(classify(b, semaphore) for b in wave)):
            decisions.update(result)
        print(f"  classified {len(decisions)}/{len(rows)}  spend ${SPEND.usd:.2f}", flush=True)

    entries = []
    for row in rows:
        d = decisions.get(row.slug)
        if not d:
            continue
        entries.append({
            "slug": row.slug, "name": row.name, "category": row.category, "uses": row.uses,
            "proposed": d["decision"], "domains": d.get("domains", []), "reason": d.get("reason"),
            "verified": None, "final": "unchanged",
        })
    to_verify = [e for e in entries if e["proposed"] != "none"]
    for wave in chunks(chunks(to_verify, args.batch), args.concurrency):
        if args.max_cost and SPEND.usd >= args.max_cost:
            print(f"Spend cap reached (${SPEND.usd:.2f}); unverified proposals stay unchanged.", flush=True)
            break
        for answers in await asyncio.gather(*(verify(b, semaphore) for b in wave)):
            for e in to_verify:
                if e["slug"] in answers:
                    e["verified"] = answers[e["slug"]]
    for e in to_verify:
        if e["verified"] == "confirm":
            e["final"] = e["proposed"]

    report(entries)
    args.plan.write_text(json.dumps({"spend_usd": round(SPEND.usd, 2), "entries": entries}, indent=1))
    print(f"Plan written to {args.plan}. Nothing changed in the data.")


def report(entries) -> None:
    print("\n== Classification")
    print(f"proposed: {dict(Counter(e['proposed'] for e in entries))}")
    print(f"final (after check): {dict(Counter(e['final'] for e in entries))}")
    uses = Counter()
    for e in entries:
        if e["final"] in {"aspect", "instrument"}:
            uses[e["domains"][0]] += e["uses"]
        elif e["final"] == "covers":
            uses["(composite)"] += e["uses"]
    print(f"finding uses by domain: {dict(uses.most_common())}")
    print("\n-- rejected by the check (most used)")
    for e in sorted((e for e in entries if e["proposed"] != "none" and e["final"] == "unchanged"),
                    key=lambda e: -e["uses"])[:15]:
        print(f"  {e['slug']} ({e['uses']}): {describe(e)}")
    print(f"\nspend: ${SPEND.usd:.2f} over {SPEND.calls} calls")


async def apply(args) -> None:
    entries = json.loads(args.apply.read_text())["entries"]
    todo = [e for e in entries if e["final"] in {"aspect", "instrument", "covers"}]
    applied, refused = [], []
    async with AsyncSessionLocal() as db:
        ids = dict((await db.execute(sql(
            "SELECT er.slug, e.id FROM entities e JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current "
            "WHERE NOT e.is_merged AND NOT e.is_rejected"
        ))).all())
        service = OutcomeDomainService(db)
        for e in todo:
            entity_id = ids.get(e["slug"])
            if entity_id is None:
                refused.append(f"{e['slug']}: no longer an active entity")
                continue
            reason = f"{args.run}: {describe(e)}"
            try:
                if e["final"] == "covers":
                    await service.link_composite(entity_id, e["domains"], origin="classification",
                                                 reason=reason, run_label=args.run)
                else:
                    await service.link(entity_id, e["domains"][0], e["final"], origin="classification",
                                       reason=reason, run_label=args.run)
                await db.commit()
                applied.append(e["slug"])
            except OutcomeDomainConflict as exc:
                await db.rollback()
                refused.append(f"{e['slug']}: {exc}")
    out = args.apply.with_suffix(f".{args.run}.applied.json")
    out.write_text(json.dumps({"run": args.run, "applied": applied, "refused": refused}, indent=1))
    print(f"{len(applied)} linked, {len(refused)} refused; report in {out}")


async def main(args) -> None:
    try:
        if args.apply:
            await apply(args)
        else:
            await plan(args)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--plan", type=Path, help="write the classification plan here")
    parser.add_argument("--apply", type=Path, help="apply this reviewed plan")
    parser.add_argument("--run", help="run label recorded on the links (required with --apply)")
    parser.add_argument("--skip-plan", type=Path, action="append", help="entities of this plan are not reclassified")
    parser.add_argument("--limit", type=int)
    parser.add_argument("--batch", type=int, default=30)
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--max-cost", type=float, default=5.0)
    args = parser.parse_args()
    if bool(args.plan) == bool(args.apply) or (args.apply and not args.run):
        parser.error("give --plan, or --apply with --run")
    asyncio.run(main(args))
