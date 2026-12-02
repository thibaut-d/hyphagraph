"""
Split relations whose agents were tested separately into one relation per agent.

    uv run python scripts/split_multi_agent.py            # dry run: how many relations
    uv run python scripts/split_multi_agent.py --apply    # classify with the light LLM, split

"Duloxetine and milnacipran reduced pain" lists two drugs each tested: two claims, which add
up with the other duloxetine / milnacipran evidence. "Exercise combined with education" is
one regimen: kept as is. The light LLM reads each relation's source sentence and decides;
in doubt, or when the sentence uses combination wording ("combined", "+", "plus",
"adjunctive"), the relation is kept.

A split copies the relation (same source, kind, scope, confidence, other roles) once per
extra agent and removes the extra agents from the original.
"""
import argparse
import asyncio
import json
import re
import sys
from pathlib import Path

from sqlalchemy import text as sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.llm.base import LLMError  # noqa: E402
from app.llm.client import get_prefill_llm_provider  # noqa: E402

MULTI_AGENT = """
    SELECT r.id AS relation_id, rr.id AS revision_id, rr.kind,
           array_agg(er.slug ORDER BY er.slug) AS agents,
           (SELECT se.extraction_data->>'text_span' FROM staged_extractions se
             WHERE se.materialized_relation_id = r.id LIMIT 1) AS span
    FROM relations r
    JOIN relation_revisions rr ON rr.relation_id = r.id AND rr.is_current
    JOIN relation_role_revisions rl ON rl.relation_revision_id = rr.id AND rl.role_type = 'agent'
    JOIN entity_revisions er ON er.entity_id = rl.entity_id AND er.is_current
    WHERE NOT r.is_rejected
    GROUP BY r.id, rr.id, rr.kind
    HAVING count(*) > 1
"""

# Combination wording in the sentence: never split, whatever the model says.
COMBINATION_WORDING = re.compile(r"combin|with or without|alone or with|\+|\bplus\b|adjunct|add-on|added to|together with|co-administ", re.I)

SYSTEM = "You read findings from medical abstracts. Answer with JSON only."
PROMPT = """For each finding, say whether its agents were given TOGETHER as one combined regimen
("combination": "X plus Y", "X combined with Y", "adjunctive Y", a multicomponent programme)
or are a list of interventions EACH tested or reported on its own ("separate": "duloxetine and
milnacipran reduced pain", "SNRIs, pregabalin and exercise were effective", "X or Y").
Answer "unsure" when the sentence does not tell.

Respond with JSON: {{"answers": {{"<id>": "combination" | "separate" | "unsure", ...}}}}

Findings:
{findings}"""


def _columns(rows) -> list[str]:
    return [row[0] for row in rows]


async def decide(rows, batch_size: int) -> dict[str, str]:
    llm = get_prefill_llm_provider()
    answers: dict[str, str] = {}
    for start in range(0, len(rows), batch_size):
        batch = rows[start:start + batch_size]
        findings = "\n".join(
            f'- id {i}: agents {", ".join(row.agents)} — {json.dumps((row.span or "")[:400])}'
            for i, row in enumerate(batch, start)
        )
        try:
            response = await llm.generate_json(prompt=PROMPT.format(findings=findings), system_prompt=SYSTEM, max_tokens=3000)
        except LLMError as exc:
            print(f"  batch skipped: {exc}")
            continue
        got = response.get("answers") if isinstance(response.get("answers"), dict) else {}
        answers.update({str(k): v for k, v in got.items() if v in {"combination", "separate", "unsure"}})
    return answers


async def split(db, row, revision_columns: list[str], role_columns: list[str]) -> int:
    agents = (await db.execute(
        sql("SELECT id, entity_id FROM relation_role_revisions WHERE relation_revision_id = :rev AND role_type = 'agent' ORDER BY id"),
        {"rev": row.revision_id},
    )).all()
    revision_copy = ", ".join(revision_columns)
    role_copy = ", ".join(role_columns)
    for _, entity_id in agents[1:]:
        new_relation = (await db.execute(
            sql("INSERT INTO relations (id, source_id, created_at, is_rejected) "
                "SELECT gen_random_uuid(), source_id, created_at, false FROM relations WHERE id = :id RETURNING id"),
            {"id": row.relation_id},
        )).scalar()
        new_revision = (await db.execute(
            sql(f"INSERT INTO relation_revisions (id, relation_id, {revision_copy}) "
                f"SELECT gen_random_uuid(), :rel, {revision_copy} FROM relation_revisions WHERE id = :rev RETURNING id"),
            {"rel": new_relation, "rev": row.revision_id},
        )).scalar()
        await db.execute(
            sql(f"INSERT INTO relation_role_revisions (id, relation_revision_id, {role_copy}) "
                f"SELECT gen_random_uuid(), :new_rev, {role_copy} FROM relation_role_revisions "
                f"WHERE relation_revision_id = :rev AND (role_type <> 'agent' OR entity_id = :agent)"),
            {"new_rev": new_revision, "rev": row.revision_id, "agent": entity_id},
        )
    await db.execute(
        sql("DELETE FROM relation_role_revisions WHERE id = ANY(:ids)"),
        {"ids": [role_id for role_id, _ in agents[1:]]},
    )
    return len(agents) - 1


async def main(args) -> None:
    async with AsyncSessionLocal() as db:
        rows = (await db.execute(sql(MULTI_AGENT))).all()
        print(f"{len(rows)} relations with several agents.")
        if not args.apply:
            print("Dry run. Re-run with --apply (light LLM, a few cents; back up the database first).")
            return
        if args.plan and args.plan.exists():
            by_relation = json.loads(args.plan.read_text())
            answers = {str(i): by_relation.get(str(row.relation_id), "unanswered") for i, row in enumerate(rows)}
            print(f"Decisions read from {args.plan}.")
        else:
            answers = await decide(rows, args.batch_size)
            if args.plan:
                args.plan.write_text(json.dumps(
                    {str(row.relation_id): answers.get(str(i), "unanswered") for i, row in enumerate(rows)}, indent=1))
        revision_columns = _columns((await db.execute(sql(
            "SELECT column_name FROM information_schema.columns WHERE table_name = 'relation_revisions' "
            "AND column_name NOT IN ('id', 'relation_id') ORDER BY ordinal_position"))).all())
        role_columns = _columns((await db.execute(sql(
            "SELECT column_name FROM information_schema.columns WHERE table_name = 'relation_role_revisions' "
            "AND column_name NOT IN ('id', 'relation_revision_id') ORDER BY ordinal_position"))).all())
        tally = {"combination": 0, "separate": 0, "unsure": 0, "unanswered": 0}
        created = 0
        for i, row in enumerate(rows):
            answer = answers.get(str(i), "unanswered")
            if answer not in tally:
                answer = "unanswered"
            if answer == "separate" and COMBINATION_WORDING.search(row.span or ""):
                answer = "combination"
            tally[answer] += 1
            if answer == "separate":
                created += await split(db, row, revision_columns, role_columns)
                if args.verbose:
                    print(f"  split  {', '.join(row.agents)} — {(row.span or '')[:90]}")
            elif args.verbose:
                print(f"  {answer:7s} {', '.join(row.agents)} — {(row.span or '')[:90]}")
        await db.commit()
        print(json.dumps(tally), f"-> {created} relations created by splitting.")


async def run(args) -> None:
    try:
        await main(args)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--batch-size", type=int, default=40)
    parser.add_argument("--verbose", action="store_true")
    parser.add_argument("--plan", type=Path, help="JSON relation_id->decision: written when absent, applied as is when present")
    asyncio.run(run(parser.parse_args()))
