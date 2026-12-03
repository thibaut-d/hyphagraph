"""
Undo an applied graph-consolidation run (TODO-graph-consolidation.md, phase 2).

    uv run python scripts/undo_consolidation.py --run compounds-2026-12-03            # show what would be undone
    uv run python scripts/undo_consolidation.py --run compounds-2026-12-03 --confirm  # undo it

Splits are undone in reverse order (EntityDecompositionService.undo restores the moved
roles, removes the qualifier written, reactivates the compound and its is-a links);
the run's is-a links (origin "consolidation", reason "<run>: ...") are deactivated;
the run's entity merges (synonym runs, "synonyms-<stamp>") are undone, latest first;
the run's outcome domain links (classify_outcome_domains.py) are deactivated.
Roles whose relation was revised since the split are left as they are and counted.
"""
import argparse
import asyncio
import sys
from pathlib import Path

from sqlalchemy import select

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import AsyncSessionLocal, engine  # noqa: E402
from app.models.entity_decomposition import EntityDecomposition  # noqa: E402
from app.models.entity_merge_record import EntityMergeRecord  # noqa: E402
from app.models.entity_subsumption import EntitySubsumption  # noqa: E402
from app.services.entity_decomposition_service import DecompositionConflict, EntityDecompositionService  # noqa: E402
from app.services.entity_merge_service import EntityMergeService, MergeUndoConflict  # noqa: E402
from app.services.entity_subsumption_service import EntitySubsumptionService  # noqa: E402
from app.services.outcome_domain_service import OutcomeDomainService  # noqa: E402
from app.models.entity_outcome_domain import EntityOutcomeDomain  # noqa: E402


def undo_order(records: list) -> list:
    """A compound split onto a head that was split afterwards (chronic-postsurgical-pain ->
    postsurgical-pain -> pain) comes back last: a split is undone only once no remaining
    split of the run has its head as source. Timestamps cannot tell, they may be equal."""
    remaining, ordered = list(records), []
    while remaining:
        sources = {r.source_entity_id for r in remaining}
        ready = [r for r in remaining if r.target_entity_id not in sources] or remaining[:1]
        ordered.extend(ready)
        remaining = [r for r in remaining if r not in ready]
    return ordered


async def undo_run(db, run: str, *, confirm: bool) -> dict:
    records = (
        await db.execute(
            select(EntityDecomposition)
            .where(EntityDecomposition.run_label == run, EntityDecomposition.undone_at.is_(None))
            .order_by(EntityDecomposition.created_at.desc(), EntityDecomposition.source_slug)
        )
    ).scalars().all()
    links = (
        await db.execute(
            select(EntitySubsumption).where(
                EntitySubsumption.is_active.is_(True),
                EntitySubsumption.origin == "consolidation",
                EntitySubsumption.reason.like(f"{run}: %"),
            )
        )
    ).scalars().all()
    merges = (
        await db.execute(
            select(EntityMergeRecord)
            .where(EntityMergeRecord.run_label == run, EntityMergeRecord.undone_at.is_(None))
            .order_by(EntityMergeRecord.created_at.desc())
        )
    ).scalars().all()
    domain_links = (
        await db.execute(
            select(EntityOutcomeDomain.id).where(
                EntityOutcomeDomain.run_label == run, EntityOutcomeDomain.is_active.is_(True)
            )
        )
    ).scalars().all()
    summary = {
        "splits": len(records), "links": len(links), "merges": len(merges), "domain_links": len(domain_links),
        "roles_restored": 0, "roles_skipped": 0, "refused": [],
    }
    if not confirm:
        return summary
    await OutcomeDomainService(db).deactivate_run(run, reason=f"undo run {run}")
    await db.commit()
    merge_service = EntityMergeService(db)
    for record in undo_order(merges):
        try:
            result = await merge_service.undo_merge(record.id, note=f"undo run {run}")
            await db.commit()
            summary["roles_restored"] += result.roles_restored
            summary["roles_skipped"] += result.roles_skipped
        except MergeUndoConflict as exc:
            await db.rollback()
            summary["refused"].append(f"{record.source_slug}: {exc}")
    service = EntityDecompositionService(db)
    for record in undo_order(records):
        try:
            result = await service.undo(record.id, note=f"undo run {run}")
            await db.commit()
            summary["roles_restored"] += result.roles_restored
            summary["roles_skipped"] += result.roles_skipped
        except DecompositionConflict as exc:
            await db.rollback()
            summary["refused"].append(f"{record.source_slug}: {exc}")
    hierarchy = EntitySubsumptionService(db)
    for link in links:
        await hierarchy.deactivate_link(link.id, reason=f"undo run {run}")
    await db.commit()
    return summary


async def main(args) -> None:
    try:
        async with AsyncSessionLocal() as db:
            summary = await undo_run(db, args.run, confirm=args.confirm)
        print(summary)
        if not args.confirm:
            print("Nothing changed. Add --confirm to undo.")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--run", required=True)
    parser.add_argument("--confirm", action="store_true")
    asyncio.run(main(parser.parse_args()))
