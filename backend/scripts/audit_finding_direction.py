"""
Check the direction of "treats" findings whose wording suggests a mistake, with the main
model, and fix the confirmed errors (TODO-outcome-domains.md, quality).

    uv run python scripts/audit_finding_direction.py --plan audit.json                # check, change nothing
    uv run python scripts/audit_finding_direction.py --apply audit.json --run R       # apply a reviewed plan
    uv run python scripts/audit_finding_direction.py --undo audit.R.applied.json      # put everything back

Candidates: current "treats" findings recorded as "supports" whose assertion has a
negative cue ("worse", "did not", "outweighed", "low tolerability"...) or is about
tolerability, safety or adverse effects. Case found by hand: "the tolerability of nabilone
was low" stored as "nabilone treats tolerability, supports".

For each one the main model answers:
- ok: the assertion does say the agent improves the target;
- contradicts: it says the agent worsens the target or is worse than the comparator;
- neutral: no difference / no effect;
- not_treatment: the agent is not an intervention acting on the target (a barrier, a
  cause, an adverse factor: "lack of training is a barrier to diagnosis").

Apply: a direction fix is a new relation revision (roles copied, the old revision kept,
evidence_context.direction_audit = {run, previous}: the top level of scope only holds
scalar qualifiers, an object there breaks every read of the relation); not_treatment rejects the relation
(relations.is_rejected, reversible). The applied report lists every change for --undo.
"""
import argparse
import asyncio
import json
import sys
from pathlib import Path

from sqlalchemy import select, text as sql, update

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.llm.base import LLMError  # noqa: E402
from app.llm.client import get_llm_provider  # noqa: E402
from app.llm.spend import SPEND  # noqa: E402
from app.models.relation import Relation  # noqa: E402
from app.models.relation_revision import RelationRevision  # noqa: E402
from app.models.relation_role_revision import RelationRoleRevision  # noqa: E402
from app.utils.revision_helpers import create_new_revision  # noqa: E402

NEGATIVE = r"\m(not|no|failed|fail|worse|lower|low|poor|outweigh\w*|ineffective|lack|insufficient|unfavou?rable|inferior|harm\w*)\M"
HARMS = r"(tolerab|adverse|safety|side effect|dropout|drop-out|withdrawal|acceptab|discontinu)"

CANDIDATES = f"""
    SELECT r.id, rr.id AS revision_id, rr.scope->'evidence_context'->>'assertion_text' AS assertion,
           (SELECT string_agg(ro.role_type || '=' || er.slug, ', ' ORDER BY ro.role_type)
              FROM relation_role_revisions ro
              JOIN entity_revisions er ON er.entity_id = ro.entity_id AND er.is_current
             WHERE ro.relation_revision_id = rr.id) AS roles
    FROM relations r JOIN relation_revisions rr ON rr.relation_id = r.id AND rr.is_current
    WHERE NOT r.is_rejected AND rr.kind = 'treats' AND rr.direction = 'supports'
      AND coalesce(rr.scope->'evidence_context'->>'statement_kind', 'finding') = 'finding'
      AND rr.scope->'evidence_context'->'direction_audit' IS NULL
      AND (rr.scope->'evidence_context'->>'assertion_text' ~* '{NEGATIVE}'
           OR rr.scope->'evidence_context'->>'assertion_text' ~* '{HARMS}')
    ORDER BY r.created_at
"""

SYSTEM = "You check findings extracted from medical abstracts. Answer with JSON only."
PROMPT = """Each finding below was stored as "AGENT treats TARGET" with direction "supports",
meaning: the source says the agent improves the target (or is better than its comparator on it).
Read the assertion (what the source says) and answer for each id:
- "ok": the assertion does say the agent improves the target / is better on it (a small or
  clinically unimportant but significant improvement is still "ok");
- "contradicts": it says the agent worsens the target, or is worse / less tolerated than the
  comparator, or its harms outweigh its benefits;
- "neutral": it says there is no difference or no effect;
- "not_treatment": the agent is not an intervention acting on the target (a barrier, a cause,
  a side effect, a risk factor).
For tolerability, safety or acceptability targets, "supports" means better tolerated / safer.

{items}

Answer: {{"answers": {{"<id>": {{"verdict": "ok|contradicts|neutral|not_treatment", "reason": "<8 words>"}}}}}}"""


async def plan(path: Path, batch: int, max_cost: float) -> None:
    async with AsyncSessionLocal() as db:
        rows = (await db.execute(sql(CANDIDATES))).all()
    llm = get_llm_provider()
    entries = []
    for start in range(0, len(rows), batch):
        if SPEND.usd >= max_cost:
            print(f"stopped at the cost cap (${SPEND.usd:.2f})")
            break
        chunk = rows[start:start + batch]
        items = "\n".join(f"- id {i}: [{row.roles}] {row.assertion}" for i, row in enumerate(chunk))
        try:
            response = await llm.generate_json(prompt=PROMPT.format(items=items), system_prompt=SYSTEM, max_tokens=4000)
        except LLMError as exc:
            print(f"chunk {start}: {exc}")
            continue
        answers = response.get("answers") if isinstance(response.get("answers"), dict) else {}
        for i, row in enumerate(chunk):
            answer = answers.get(str(i)) or {}
            verdict = answer.get("verdict") if answer.get("verdict") in ("ok", "contradicts", "neutral", "not_treatment") else "ok"
            entries.append({
                "relation_id": str(row.id), "revision_id": str(row.revision_id), "roles": row.roles,
                "assertion": row.assertion, "verdict": verdict, "reason": answer.get("reason"),
            })
    counts: dict[str, int] = {}
    for entry in entries:
        counts[entry["verdict"]] = counts.get(entry["verdict"], 0) + 1
    path.write_text(json.dumps({"spend_usd": round(SPEND.usd, 3), "counts": counts, "entries": entries}, indent=1, ensure_ascii=False))
    print(json.dumps({"candidates": len(rows), "checked": len(entries), "counts": counts, "spend_usd": round(SPEND.usd, 3)}))
    for entry in entries:
        if entry["verdict"] != "ok":
            print(f"  {entry['verdict']:13} [{entry['roles']}] {entry['assertion'][:150]}")
    print(f"Plan written to {path}. Nothing changed in the data.")


def audited_scope(scope: dict | None, verdict: str, run: str, reason: str | None) -> dict:
    scope = json.loads(json.dumps(scope or {}))
    context = scope.setdefault("evidence_context", {})
    if "finding_polarity" in context:
        context["finding_polarity"] = verdict
    context["direction_audit"] = {"run": run, "previous": "supports", "reason": reason}
    return scope


def restored_scope(scope: dict | None) -> tuple[dict, str]:
    scope = json.loads(json.dumps(scope or {}))
    context = scope.get("evidence_context") or {}
    audit = context.pop("direction_audit", None) or scope.pop("direction_audit", None) or {}
    previous = audit.get("previous", "supports")
    if "finding_polarity" in context:
        context["finding_polarity"] = previous
    return scope, previous


async def _new_revision(db, revision: RelationRevision, direction: str, scope: dict) -> RelationRevision:
    roles = (await db.execute(
        select(RelationRoleRevision).where(RelationRoleRevision.relation_revision_id == revision.id)
    )).scalars().all()
    data = {
        "kind": revision.kind, "direction": direction, "confidence": revision.confidence, "scope": scope,
        "notes": revision.notes, "created_with_llm": revision.created_with_llm, "created_by_user_id": None,
        "status": revision.status, "llm_review_status": revision.llm_review_status,
        "confirmed_by_user_id": revision.confirmed_by_user_id, "confirmed_at": revision.confirmed_at,
    }
    new = await create_new_revision(db, RelationRevision, "relation_id", revision.relation_id, data, set_as_current=True)
    for role in roles:
        db.add(RelationRoleRevision(
            relation_revision_id=new.id, entity_id=role.entity_id, role_type=role.role_type,
            weight=role.weight, coverage=role.coverage, disagreement=role.disagreement, confidence=role.confidence,
        ))
    await db.flush()
    return new


async def apply(path: Path, run: str) -> None:
    entries = json.loads(path.read_text())["entries"]
    changes = []
    async with AsyncSessionLocal() as db:
        for entry in entries:
            verdict = entry["verdict"]
            if verdict == "ok":
                continue
            revision = (await db.execute(select(RelationRevision).where(
                RelationRevision.relation_id == entry["relation_id"], RelationRevision.is_current.is_(True)
            ))).scalar_one_or_none()
            if revision is None or str(revision.id) != entry["revision_id"] or revision.direction != "supports":
                changes.append({**entry, "skipped": "changed since the plan"})
                continue
            if verdict == "not_treatment":
                await db.execute(update(Relation).where(Relation.id == revision.relation_id).values(is_rejected=True))
                changes.append({**entry, "action": "rejected"})
                continue
            scope = audited_scope(revision.scope, verdict, run, entry.get("reason"))
            new = await _new_revision(db, revision, verdict, scope)
            changes.append({**entry, "action": f"direction -> {verdict}", "new_revision_id": str(new.id)})
        await db.commit()
    out = path.with_name(f"{path.stem}.{run}.applied.json")
    out.write_text(json.dumps({"run": run, "changes": changes}, indent=1, ensure_ascii=False))
    done = [c for c in changes if "action" in c]
    print(f"{len(done)} changed, {len(changes) - len(done)} skipped; report in {out}")


async def undo(path: Path) -> None:
    report = json.loads(path.read_text())
    restored = 0
    async with AsyncSessionLocal() as db:
        for change in report["changes"]:
            action = change.get("action")
            if action == "rejected":
                await db.execute(update(Relation).where(Relation.id == change["relation_id"]).values(is_rejected=False))
                restored += 1
            elif action and action.startswith("direction"):
                revision = (await db.execute(select(RelationRevision).where(
                    RelationRevision.relation_id == change["relation_id"], RelationRevision.is_current.is_(True)
                ))).scalar_one_or_none()
                if revision is None or str(revision.id) != change["new_revision_id"]:
                    print(f"skipped {change['relation_id']}: changed since the run")
                    continue
                scope, previous = restored_scope(revision.scope)
                await _new_revision(db, revision, previous, scope)
                restored += 1
        await db.commit()
    print(f"{restored} changes undone (run {report['run']})")


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--plan", type=Path)
    group.add_argument("--apply", type=Path)
    group.add_argument("--undo", type=Path, help="an .applied.json report")
    parser.add_argument("--run")
    parser.add_argument("--batch", type=int, default=25)
    parser.add_argument("--max-cost", type=float, default=2.0)
    args = parser.parse_args()
    if args.apply and not args.run:
        parser.error("--apply needs --run")
    try:
        if args.plan:
            await plan(args.plan, args.batch, args.max_cost)
        elif args.apply:
            await apply(args.apply, args.run)
        else:
            await undo(args.undo)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
