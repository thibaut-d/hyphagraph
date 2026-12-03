"""
Classify compound entities (modifiers around another entity's slug) for the graph
consolidation (TODO-graph-consolidation.md, phase 0). Changes nothing in the data.

    uv run python scripts/consolidate_compounds.py --plan compounds.json   # classify, write the plan
    uv run python scripts/consolidate_compounds.py --plan compounds.json --limit 60 --max-cost 2

Every candidate (app/services/compound_entities.py) gets one decision:
- qualifier: the compound is its head plus a qualifier that belongs on the relation
  (timeframe, population, severity, setting, route, dosage, frequency,
  outcome_measure, location) -> to be split;
- subtype: an established narrower concept of the head -> kept, to be linked is-a;
- different: not a specialization of the head -> left alone.
The light model proposes, the main model checks every qualifier/subtype proposal;
anything it does not confirm becomes "unchanged" (in doubt, no change).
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
from app.services.compound_entities import QUALIFIER_KEYS, find_compound_candidates  # noqa: E402

ENTITIES = """
    SELECT e.id, er.slug, coalesce(t.term, er.slug) AS name, coalesce(uc.slug, 'other') AS category
    FROM entities e
    JOIN entity_revisions er ON er.entity_id = e.id AND er.is_current
    LEFT JOIN ui_categories uc ON uc.id = er.ui_category_id
    LEFT JOIN entity_terms t ON t.entity_id = e.id AND t.is_display_name AND t.language = 'en'
    WHERE NOT e.is_merged AND NOT e.is_rejected
"""
# Roles each entity plays in current confirmed relations (how it is used).
ROLE_USE = """
    SELECT rr.entity_id, rr.role_type, count(DISTINCT rv.relation_id) AS n
    FROM relation_role_revisions rr
    JOIN relation_revisions rv ON rv.id = rr.relation_revision_id AND rv.is_current AND rv.status = 'confirmed'
    JOIN relations r ON r.id = rv.relation_id AND NOT r.is_rejected
    GROUP BY 1, 2
"""

SYSTEM = "You curate a biomedical knowledge graph about pain. Answer with JSON only."
QUALIFIER_LIST = "\n".join(f"  - {key}: {meaning}" for key, meaning in QUALIFIER_KEYS.items())
CLASSIFY_PROMPT = """Each item is a COMPOUND entity whose name contains the name of another entity, its HEAD.
Decide what the compound is relative to its head:

- "qualifier": the same concept as the head, with a modifier that describes the circumstances
  of a finding rather than a different thing. The modifier must then be stored on the relation
  as one of these qualifiers:
{qualifiers}
  Examples: postoperative-opioid-consumption -> opioid-consumption (timeframe: postoperative);
  aquatic-physical-therapy -> physical-therapy (setting: aquatic); adults-aged-18-65 -> adults
  (population: aged 18-65); serious-adverse-events -> adverse-events (severity: serious);
  sleep-quality -> sleep (outcome_measure: quality).
- "subtype": an established narrower concept, a kind of the head that clinicians or
  researchers treat as its own category, where pooling findings with the head would mix
  different groups. Disease duration (chronic, acute), disease type (type 2, episodic,
  neuropathic), the anatomical site that defines a distinct condition (knee osteoarthritis),
  a named form of a therapy (aerobic exercise, cognitive behavioural therapy).
- "different": not a specialization of the head: an instrument or scale named after the concept
  (oswestry-disability-index), a mechanism or test (conditioned-pain-modulation), another disease
  (obstructive-sleep-apnea), a combination, an unrelated meaning of the shared words.

When unsure, answer "different". Use "qualifier" only when every finding about the compound is
also a finding about the head under that circumstance.

Respond with JSON:
{{"decisions": {{"<id>": {{"decision": "qualifier"|"subtype"|"different",
  "qualifier_key": "<one key above, qualifier only>", "qualifier_value": "<short text, qualifier only>"}}}}}}

{items}"""

VERIFY_PROMPT = """Each line is a proposed change to a biomedical knowledge graph about pain.
- "split X -> Y (key: value)": entity X would be merged into Y, the value written as that
  qualifier on each of X's relations. Answer "confirm" only if X is exactly Y under that
  circumstance, so pooling X's findings with Y's (qualifier kept) is scientifically sound.
- "subtype X is-a Y": X would stay an entity and be linked as a kind of Y, its findings shown
  inside Y's reading with a per-subtype breakdown. Answer "confirm" only if X is truly a narrower
  kind of Y (not an instrument, mechanism, different disease or combination).
Answer "reject" otherwise or when unsure.

Respond with JSON: {{"answers": {{"<id>": "confirm" | "reject", ...}}}}

{lines}"""


def describe(row, roles: dict) -> str:
    use = ", ".join(f"{role} {n}" for role, n in sorted(roles.get(row.id, {}).items(), key=lambda kv: -kv[1])[:4])
    return f"{row.slug} — {row.name} [{row.category}]" + (f" used as: {use}" if use else " (no relations)")


async def classify(batch, by_slug, roles, semaphore) -> dict[str, dict]:
    items = "\n".join(
        f"- id {i}: COMPOUND {describe(by_slug[c.slug], roles)} | HEAD {describe(by_slug[c.head], roles)}"
        for i, c in enumerate(batch)
    )
    async with semaphore:
        try:
            response = await get_prefill_llm_provider().generate_json(
                prompt=CLASSIFY_PROMPT.format(qualifiers=QUALIFIER_LIST, items=items),
                system_prompt=SYSTEM,
                max_tokens=8000,
            )
        except LLMError as exc:
            print(f"  classification batch skipped ({exc})", flush=True)
            return {}
    raw = response.get("decisions") if isinstance(response.get("decisions"), dict) else {}
    out = {}
    for i, candidate in enumerate(batch):
        d = raw.get(str(i)) or {}
        decision = d.get("decision") if d.get("decision") in {"qualifier", "subtype", "different"} else "different"
        key = d.get("qualifier_key")
        if decision == "qualifier" and key not in QUALIFIER_KEYS:
            decision = "different"  # a split needs a known qualifier type
        out[candidate.slug] = {
            "decision": decision,
            "qualifier_key": key if decision == "qualifier" else None,
            "qualifier_value": (d.get("qualifier_value") or candidate.modifiers) if decision == "qualifier" else None,
        }
    return out


async def verify(batch, semaphore) -> dict[str, str]:
    lines = []
    for i, e in enumerate(batch):
        if e["proposed"] == "qualifier":
            lines.append(f"- id {i}: split {e['slug']} -> {e['head']} ({e['qualifier_key']}: {e['qualifier_value']})")
        else:
            lines.append(f"- id {i}: subtype {e['slug']} is-a {e['head']}")
    async with semaphore:
        try:
            response = await get_llm_provider().generate_json(
                prompt=VERIFY_PROMPT.format(lines="\n".join(lines)), system_prompt=SYSTEM, max_tokens=4000
            )
        except LLMError as exc:
            print(f"  verification batch skipped ({exc})", flush=True)
            return {}
    answers = response.get("answers") if isinstance(response.get("answers"), dict) else {}
    return {e["slug"]: answers.get(str(i), "reject") for i, e in enumerate(batch)}


def chunks(items, size):
    return [items[i:i + size] for i in range(0, len(items), size)]


async def main(args) -> None:
    async with AsyncSessionLocal() as db:
        rows = (await db.execute(sql(ENTITIES))).all()
        roles: dict = {}
        for entity_id, role_type, n in (await db.execute(sql(ROLE_USE))).all():
            roles.setdefault(entity_id, {})[role_type] = n
    by_slug = {row.slug: row for row in rows}
    candidates = find_compound_candidates(set(by_slug))
    uses = {row.slug: sum(roles.get(row.id, {}).values()) for row in rows}
    candidates.sort(key=lambda c: -uses[c.slug])  # most used first: they matter most
    if args.limit:
        candidates = candidates[: args.limit]
    print(f"{len(rows)} active entities, {len(candidates)} compound candidates to classify.", flush=True)

    semaphore = asyncio.Semaphore(args.concurrency)
    decisions: dict[str, dict] = {}
    for wave in chunks(chunks(candidates, args.batch), args.concurrency):
        if args.max_cost and SPEND.usd >= args.max_cost:
            print(f"Spend cap reached (${SPEND.usd:.2f}); stopping classification.", flush=True)
            break
        for result in await asyncio.gather(*(classify(batch, by_slug, roles, semaphore) for batch in wave)):
            decisions.update(result)
        print(f"  classified {len(decisions)}/{len(candidates)}  spend ${SPEND.usd:.2f}", flush=True)

    entries = []
    for c in candidates:
        if c.slug not in decisions:
            continue
        d = decisions[c.slug]
        entries.append({
            "slug": c.slug, "head": c.head, "modifiers": c.modifiers,
            "relations": uses[c.slug], "head_relations": uses[c.head],
            "proposed": d["decision"], "qualifier_key": d["qualifier_key"], "qualifier_value": d["qualifier_value"],
            "verified": None, "final": "unchanged",
        })

    to_verify = [e for e in entries if e["proposed"] in {"qualifier", "subtype"}]
    for wave in chunks(chunks(to_verify, args.batch), args.concurrency):
        if args.max_cost and SPEND.usd >= args.max_cost:
            print(f"Spend cap reached (${SPEND.usd:.2f}); unverified proposals stay unchanged.", flush=True)
            break
        for answers in await asyncio.gather(*(verify(batch, semaphore) for batch in wave)):
            for e in to_verify:
                if e["slug"] in answers:
                    e["verified"] = answers[e["slug"]]
    for e in entries:
        if e["proposed"] in {"qualifier", "subtype"} and e["verified"] == "confirm":
            e["final"] = e["proposed"]

    report(entries)
    if args.plan:
        args.plan.write_text(json.dumps({"spend_usd": round(SPEND.usd, 2), "entries": entries}, indent=1))
        print(f"Plan written to {args.plan}. Nothing changed in the data.")


def report(entries) -> None:
    proposed = Counter(e["proposed"] for e in entries)
    final = Counter(e["final"] for e in entries)
    rel = Counter()
    for e in entries:
        rel[e["final"]] += e["relations"]
    rejected = sum(1 for e in entries if e["proposed"] in {"qualifier", "subtype"} and e["verified"] != "confirm")
    print("\n== Classification")
    print(f"proposed: {dict(proposed)}")
    print(f"final (after check): {dict(final)}  ({rejected} proposals not confirmed -> unchanged)")
    print(f"relations by final decision: {dict(rel)}")
    keys = Counter(e["qualifier_key"] for e in entries if e["final"] == "qualifier")
    print(f"qualifier types: {dict(keys)}")
    for decision in ("qualifier", "subtype"):
        print(f"\n-- {decision} (most used)")
        for e in sorted((e for e in entries if e["final"] == decision), key=lambda e: -e["relations"])[:15]:
            extra = f"  [{e['qualifier_key']}: {e['qualifier_value']}]" if decision == "qualifier" else ""
            print(f"  {e['slug']} ({e['relations']}) -> {e['head']}{extra}")
    print("\n-- rejected by the check (most used)")
    for e in sorted((e for e in entries if e["proposed"] in {"qualifier", "subtype"} and e["verified"] != "confirm"),
                    key=lambda e: -e["relations"])[:10]:
        print(f"  {e['slug']} -> {e['head']}  (proposed {e['proposed']})")
    print(f"\nspend: ${SPEND.usd:.2f} over {SPEND.calls} calls")


async def run(args) -> None:
    try:
        await main(args)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--plan", type=Path, help="write the classification plan (JSON) here")
    parser.add_argument("--limit", type=int, help="classify only the N most used candidates")
    parser.add_argument("--batch", type=int, default=30)
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--max-cost", type=float, default=15.0, help="stop when the estimated spend reaches this (USD)")
    asyncio.run(run(parser.parse_args()))
