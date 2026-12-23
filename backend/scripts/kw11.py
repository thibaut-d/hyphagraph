"""Isolated KW-11. Initialize once, then run or replay the same immutable plan."""

import argparse
import asyncio
import json
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from hashlib import sha256
from pathlib import Path
from uuid import UUID, uuid4

import httpx
from sqlalchemy import event, select
from sqlalchemy.engine import URL, Connection
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.models.base import Base
from app.models.user import User
from app.models.workbench import WorkAttempt, WorkMember, WorkProject
from app.schemas.workbench_extraction import Request, Usage
from app.schemas.workbench_project import Assignment, Manifest
from app.services.workbench_extraction import WorkbenchExtraction, cost_nano
from app.services.workbench_openai import PRICE_DATE, RATES, PublicPassages, settings
from app.services.workbench_project import _digest
from app.services.workbench_proposals import build_request
from scripts.kw11_checks import observations
from scripts.kw11_sources import CURRENT, LIMIT_CENTS, SOURCES, source_manifest

ROOT = Path(__file__).resolve().parents[2] / ".temp" / "workbench" / "kw11"
CAP_CENTS = 500
REPEATS = 2
NANO = 1_000_000_000


def verify_plan(manifests: list[Manifest]) -> frozenset[str]:
    if len(manifests) != 3 or len(manifests) * REPEATS * LIMIT_CENTS > CAP_CENTS:
        raise ValueError("invalid calibration size or spending limit")
    prompts = set()
    for m in manifests:
        total = 0
        if m.spending_limit_cents != LIMIT_CENTS:
            raise ValueError("changed project budget")
        for model in RATES:
            cfg = settings(model)
            req = build_request(m, _digest(m.model_dump(mode="json")), cfg)
            if len(req.prompt.encode()) > cfg.input_limit:
                raise ValueError("prompt exceeds byte limit")
            prompts.add(req.prompt_digest)
            total += cost_nano(
                cfg.tariff, Usage(input_tokens=cfg.input_limit, output_tokens=cfg.output_limit)
            )
        if total > LIMIT_CENTS * 10_000_000:
            raise ValueError("reserved calls exceed project budget")
    if len(prompts) != len(manifests):
        raise ValueError("expected three distinct calibration prompts")
    return frozenset(prompts)


@asynccontextmanager
async def ledger(directory: Path, init: bool) -> AsyncIterator[async_sessionmaker[AsyncSession]]:
    path = directory / "kw11.sqlite3"
    if init:
        path.touch(exist_ok=False)
    if not path.is_file() or path.is_symlink():
        raise ValueError("existing local pilot ledger required")
    engine = create_async_engine(URL.create("sqlite+aiosqlite", database=str(path)))

    @event.listens_for(engine.sync_engine, "begin")
    def begin(connection: Connection) -> None:
        # SQLite ignores FOR UPDATE. Serialize the short local reservations.
        connection.exec_driver_sql("BEGIN IMMEDIATE")

    try:
        if init:
            tables = [
                t
                for t in Base.metadata.sorted_tables
                if t.name == "users" or t.name.startswith("work_")
            ]
            async with engine.begin() as conn:
                await conn.run_sync(lambda c: Base.metadata.create_all(c, tables=tables))
        yield async_sessionmaker(engine, expire_on_commit=False)
    finally:
        await engine.dispose()


async def initialize(sessions: async_sessionmaker[AsyncSession], manifests: list[Manifest]) -> None:
    verify_plan(manifests)
    owner, worker = uuid4(), uuid4()
    async with sessions.begin() as db:
        db.add_all(
            [
                User(id=uid, email=f"{uid}@example.invalid", hashed_password="disabled")
                for uid in (owner, worker)
            ]
        )
    for m in manifests * REPEATS:
        await WorkbenchExtraction(sessions, owner).create(
            m, (Assignment(user_id=worker, role="worker"),)
        )


async def projects(
    sessions: async_sessionmaker[AsyncSession], manifests: list[Manifest]
) -> tuple[UUID, list[UUID]]:
    async with sessions() as db:
        records = (
            await db.execute(
                select(WorkProject, WorkMember.user_id)
                .join(WorkMember, WorkMember.project_id == WorkProject.id)
                .where(WorkMember.role == "worker")
                .order_by(WorkProject.created_at, WorkProject.id)
            )
        ).all()
    workers = {worker for _, worker in records}
    expected = [_digest(m.model_dump(mode="json")) for m in manifests]
    if len(workers) != 1 or sorted(r.digest for r, _ in records) != sorted(expected * REPEATS):
        raise ValueError("missing or changed calibration scope")
    # Keep repeat assignment stable even if creation timestamps coincide.
    ids = [
        next_id
        for digest in expected
        for next_id in [r.id for r, _ in records if r.digest == digest]
    ]
    return workers.pop(), ids


async def run(
    sessions: async_sessionmaker[AsyncSession],
    manifests: list[Manifest],
    provider: PublicPassages | None,
) -> list[dict[str, object]]:
    verify_plan(manifests)
    worker, ids = await projects(sessions, manifests)
    service = WorkbenchExtraction(sessions, worker)
    rows = []
    for repeat in range(REPEATS):
        for i, name in enumerate(SOURCES):
            project = ids[i * REPEATS + repeat]
            for model in RATES:
                cfg = settings(model)
                async with sessions() as db:
                    attempts = (
                        await db.scalars(
                            select(WorkAttempt).where(WorkAttempt.project_id == project)
                        )
                    ).all()
                prior = [
                    a
                    for a in attempts
                    if Request.model_validate(a.request).settings.model == cfg.model
                ]
                if prior:
                    [existing] = prior
                    result = await service.replay(project, existing.id)
                    manifest = manifests[i]
                    if result.request != build_request(
                        manifest, _digest(manifest.model_dump(mode="json")), cfg
                    ):
                        raise ValueError("changed recorded request")
                elif provider is not None:
                    result = await service.extract(project, cfg, provider)
                else:
                    continue
                outcome = result.outcome
                row = {
                    "passage": name,
                    "repeat": repeat + 1,
                    "model": model,
                    "attempt": str(result.attempt_id),
                    "state": outcome.status if outcome else "unresolved",
                    "project": str(project),
                    "prompt": result.request.prompt_digest,
                    "output_digest": sha256(result.raw.encode()).hexdigest()
                    if result.raw is not None
                    else None,
                    "reserved_nano": result.reserved_nano,
                    "cost_nano": result.cost_nano,
                    "usage": result.usage.model_dump() if result.usage else None,
                    "assertions": len(outcome.submission.draft.assertions)
                    if outcome and outcome.submission
                    else 0,
                    "issues": [issue.model_dump() for issue in outcome.issues] if outcome else [],
                }
                if (
                    outcome
                    and outcome.submission
                    and manifests[i].domain.id.startswith("domain:kw11_")
                ):
                    row["calibration_checks"] = observations(name, outcome.submission.draft)
                rows.append(row)
                print(json.dumps(row), flush=True)
                if provider is not None and (
                    result.cost_nano is None
                    or result.cost_nano > result.reserved_nano
                    or not outcome
                    or outcome.status in ("timeout", "provider_error")
                    or (result.raw or "").startswith('{"unusable_response":')
                ):
                    raise RuntimeError(
                        "dispatch paused, inspect receipt and reconcile before continuing"
                    )
    return rows


async def main(action: str) -> None:
    version = CURRENT
    if action == "replay":
        async with ledger(ROOT, False) as sessions, sessions() as db:
            saved = await db.scalar(select(WorkProject.manifest).limit(1))
            version = Manifest.model_validate(saved).dictionary_version
    manifests = [source_manifest(ROOT, k, version=version) for k in SOURCES]
    approved = verify_plan(manifests)
    async with ledger(ROOT, action == "init") as sessions:
        if action == "init":
            await initialize(sessions, manifests)
            print("Created isolated ledger. No requests sent.")
            return
        if action == "run":
            if not 0 <= (datetime.now(UTC).date() - PRICE_DATE).days <= 7:
                raise RuntimeError("verify the dated tariff before sending")
            async with httpx.AsyncClient(
                timeout=90, trust_env=False, follow_redirects=False
            ) as client:
                provider = PublicPassages(client, os.environ.get("OPENAI_API_KEY", ""), approved)
                rows = await run(sessions, manifests, provider)
        else:
            rows = await run(sessions, manifests, None)
        print(
            json.dumps(
                {
                    "attempts": len(rows),
                    "settled_usd": sum(
                        int(str(r["cost_nano"])) for r in rows if r["cost_nano"] is not None
                    )
                    / NANO,
                    "outstanding_usd": sum(
                        int(str(r["reserved_nano"])) for r in rows if r["cost_nano"] is None
                    )
                    / NANO,
                }
            )
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("init", "run", "replay"))
    asyncio.run(main(parser.parse_args().action))
