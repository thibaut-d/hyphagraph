"""
Read, from each review's abstract, what it reports about its method and size, for the
review weights of the pooled review vote (app/utils/study_design.py review_weight,
inference/review_overlap.py; choice of 2026-12-04: weigh every review instead of choosing
one).

    uv run python scripts/extract_review_quality.py --plan quality.json              # read, change nothing
    uv run python scripts/extract_review_quality.py --apply quality.json --run R     # write source_metadata
    uv run python scripts/extract_review_quality.py --undo R                         # remove what run R wrote

Candidates: current source revisions whose study_design is systematic_review,
meta_analysis or review, with an abstract (document_text) and no review_quality yet.
For each, the main model answers from the title and abstract only:
n_studies, n_participants (null when not stated), systematic_search, risk_of_bias,
grade, meta_analysis (booleans: does the abstract report doing it).
Apply adds source_metadata.review_quality = {..., "run": R} in place (enrichment, no new
revision); --undo removes it where run == R.
"""
import argparse
import asyncio
import json
import sys
from collections import Counter
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm.attributes import flag_modified

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.llm.base import LLMError  # noqa: E402
from app.llm.client import get_llm_provider  # noqa: E402
from app.llm.spend import SPEND  # noqa: E402
from app.models.source_revision import SourceRevision  # noqa: E402
from app.utils.study_design import review_weight  # noqa: E402

DESIGNS = ("systematic_review", "meta_analysis", "review")
BOOLEANS = ("systematic_search", "risk_of_bias", "grade", "meta_analysis")
COUNTS = ("n_studies", "n_participants")

SYSTEM = "You read abstracts of medical reviews and report what they state. Answer with JSON only."
PROMPT = """For each review below, report only what its title and abstract state:
- n_studies: number of primary studies (trials) included in the review, null if not stated;
- n_participants: total participants of the included studies, null if not stated;
- systematic_search: true if it reports searching databases systematically (named databases,
  search dates, PRISMA), false if it is a narrative / expert review, null if unclear;
- risk_of_bias: true if it reports assessing the risk of bias or quality of included studies
  (Cochrane RoB, PEDro, Jadad, Newcastle-Ottawa...);
- grade: true if it reports rating the certainty / quality of the evidence (GRADE or similar);
- meta_analysis: true if it pools results quantitatively (pooled effect, SMD, RR, forest plot).

{items}

Answer: {{"answers": {{"<id>": {{"n_studies": int|null, "n_participants": int|null, "systematic_search": bool|null, "risk_of_bias": bool, "grade": bool, "meta_analysis": bool}}}}}}"""


def clean(answer: dict) -> dict:
    result = {}
    for key in COUNTS:
        value = answer.get(key)
        result[key] = value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else None
    for key in BOOLEANS:
        value = answer.get(key)
        result[key] = value if isinstance(value, bool) else None
    return result


async def candidates(db) -> list[SourceRevision]:
    revisions = (await db.execute(select(SourceRevision).where(SourceRevision.is_current.is_(True)))).scalars().all()
    return [
        r for r in revisions
        if (r.source_metadata or {}).get("study_design") in DESIGNS
        and not (r.source_metadata or {}).get("review_quality")
        and len(r.document_text or "") > 200
    ]


async def plan(path: Path, batch: int, max_cost: float) -> None:
    async with AsyncSessionLocal() as db:
        rows = [(str(r.source_id), r.source_metadata["study_design"], r.title or "", r.document_text[:3000])
                for r in await candidates(db)]
    llm = get_llm_provider()
    entries = []
    for start in range(0, len(rows), batch):
        if SPEND.usd >= max_cost:
            print(f"stopped at the cost cap (${SPEND.usd:.2f})")
            break
        chunk = rows[start:start + batch]
        items = "\n\n".join(f"### id {i}\nTitle: {title}\nAbstract: {text}" for i, (_, _, title, text) in enumerate(chunk))
        try:
            response = await llm.generate_json(prompt=PROMPT.format(items=items), system_prompt=SYSTEM, max_tokens=3000)
        except LLMError as exc:
            print(f"chunk {start}: {exc}")
            continue
        answers = response.get("answers") if isinstance(response.get("answers"), dict) else {}
        for i, (source_id, design, title, _) in enumerate(chunk):
            answer = answers.get(str(i))
            if not isinstance(answer, dict):
                continue
            quality = clean(answer)
            entries.append({"source_id": source_id, "design": design, "title": title[:200], "quality": quality,
                            "weight": review_weight(design, quality)})
        print(f"  read {min(start + batch, len(rows))}/{len(rows)}  spend ${SPEND.usd:.2f}", flush=True)
    stats = {
        "candidates": len(rows), "read": len(entries), "spend_usd": round(SPEND.usd, 3),
        "reported": {k: sum(1 for e in entries if e["quality"][k]) for k in (*COUNTS, *BOOLEANS)},
        "weights": dict(sorted(Counter(round(e["weight"], 1) for e in entries).items())),
    }
    path.write_text(json.dumps({**stats, "entries": entries}, indent=1, ensure_ascii=False))
    print(json.dumps(stats))
    print(f"Plan written to {path}. Nothing changed in the data.")


async def apply(path: Path, run: str) -> None:
    entries = {e["source_id"]: e for e in json.loads(path.read_text())["entries"]}
    written = 0
    async with AsyncSessionLocal() as db:
        for revision in await candidates(db):
            entry = entries.get(str(revision.source_id))
            if entry is None:
                continue
            revision.source_metadata = {**revision.source_metadata, "review_quality": {**entry["quality"], "run": run}}
            flag_modified(revision, "source_metadata")
            written += 1
        await db.commit()
    print(json.dumps({"written": written, "run": run}))


async def undo(run: str) -> None:
    undone = 0
    async with AsyncSessionLocal() as db:
        for revision in (await db.execute(select(SourceRevision))).scalars().all():
            if ((revision.source_metadata or {}).get("review_quality") or {}).get("run") == run:
                revision.source_metadata = {k: v for k, v in revision.source_metadata.items() if k != "review_quality"}
                flag_modified(revision, "source_metadata")
                undone += 1
        await db.commit()
    print(json.dumps({"undone": undone, "run": run}))


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--plan", type=Path)
    group.add_argument("--apply", type=Path)
    group.add_argument("--undo", metavar="RUN")
    parser.add_argument("--run")
    parser.add_argument("--batch", type=int, default=10)
    parser.add_argument("--max-cost", type=float, default=5.0)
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
