"""Opt-in integration test. Requires a disposable localhost PostgreSQL cluster.

Only newly created databases in that cluster are migrated. Destroy the cluster after
the run. No migrations use the ordinary application connection.
"""

import asyncio
import json
import os
import subprocess
import sys
from pathlib import Path
from uuid import uuid4

import asyncpg
import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_extraction import AttemptResult
from app.services.inference.response_cache import GRAPH_TABLES
from app.services.workbench_extraction import BudgetExceeded
from app.services.workbench_project import Conflict
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_extraction import SECOND, SETTINGS, Simulated, proposals, worker
from tests.test_workbench_policy import BROAD, STRICT, policy, reader
from tests.test_workbench_project import Run, prepare

pytestmark = pytest.mark.skipif(
    not os.environ.get("KW03_TEST_PORT"), reason="disposable PostgreSQL only"
)
BASE = "035_entity_outcome_domains"
PROJECTS = "036_workbench_projects"
EXTRACTION = "037_workbench_extraction"
POLICIES = "038_workbench_policies"
REVIEWS = "039_workbench_reviews"
PUBLISHED = "065_join_field_checks"
HEAD = "066_join_workbench_reviews"


def migrate(url: str, action: str, revision: str) -> None:
    subprocess.run(
        [sys.executable, "-m", "alembic", action, revision],
        cwd=Path(__file__).resolve().parents[1],
        env={**os.environ, "DATABASE_URL": url},
        check=True,
    )


async def new_database() -> str:
    port = int(os.environ["KW03_TEST_PORT"])
    password = os.environ["KW03_TEST_PASSWORD"]
    admin = await asyncpg.connect(
        host="127.0.0.1", port=port, user="postgres", password=password, database="postgres"
    )
    name = f"kw03_{uuid4().hex}"
    try:
        await admin.execute(f"CREATE DATABASE {name}")
    finally:
        await admin.close()
    return f"postgresql+asyncpg://postgres:{password}@127.0.0.1:{port}/{name}"


async def graph(db: asyncpg.Connection) -> dict[str, str]:
    return {
        table: await db.fetchval(
            f"SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]')::text FROM \"{table}\" t"
        )
        for table in GRAPH_TABLES
    }


async def check_dispatch(
    sessions: async_sessionmaker[AsyncSession], health: Domain, referral: Draft
) -> None:
    for settings in ((SETTINGS, SECOND), (SETTINGS, SETTINGS)):
        run = await prepare(sessions, health, referral, budget_cents=18)
        service = worker(run)
        provider = Simulated(json.dumps(proposals(referral)), usage=None)
        results = await asyncio.gather(
            *(service.extract(run.project, cfg, provider) for cfg in settings),
            return_exceptions=True,
        )
        expected_denials = int(settings[0] != settings[1])
        assert sum(isinstance(r, BudgetExceeded) for r in results) == expected_denials
        attempts = [r for r in results if isinstance(r, AttemptResult)]
        assert len(attempts) == 2 - expected_denials
        [attempt_id] = provider.calls
        assert all(r.attempt_id == attempt_id for r in attempts)
        saved = await service.replay(run.project, attempt_id)
        assert saved.outcome and saved.outcome.status == "draft"
        assert saved.cost_nano is None and saved.usage is None
        assert await service.extract(run.project, saved.request.settings, provider) == saved
        assert provider.calls == [attempt_id]


async def check_review(run: Run) -> None:
    from app.schemas.workbench_review import Command
    from app.services.workbench_review import WorkbenchReview

    reviewer = WorkbenchReview(run.reviewer.sessions, run.reviewer.actor_id)
    pair = await reviewer.compare(run.project, BROAD)
    assert pair.alignments
    results = await asyncio.gather(
        *(
            reviewer.decide(
                run.project,
                BROAD,
                Command(
                    comparison=pair.key,
                    operation_id=uuid4(),
                    target=pair.alignments[0].id,
                    action="defer",
                    expected=0,
                    reason="Simulated review",
                ),
            )
            for _ in range(2)
        ),
        return_exceptions=True,
    )
    assert sum(isinstance(result, Conflict) for result in results) == 1
    assert len((await reviewer.journal(run.project, BROAD)).events) == 1
    with pytest.raises(DBAPIError, match="immutable workbench history"):
        async with reviewer.sessions.begin() as db:
            await db.execute(text("DELETE FROM work_reviews"))


async def test_empty_upgrade() -> None:
    url = await new_database()
    migrate(url, "upgrade", "head")
    db = await asyncpg.connect(url.replace("+asyncpg", ""))
    try:
        assert await db.fetchval("SELECT version_num FROM alembic_version") == HEAD
        assert await db.fetchval("SELECT count(*) FROM work_projects") == 0
    finally:
        await db.close()


@pytest.mark.parametrize("start", [REVIEWS, PUBLISHED])
async def test_join_keeps_either_side(start: str) -> None:
    url = await new_database()
    migrate(url, "upgrade", start)
    db = await asyncpg.connect(url.replace("+asyncpg", ""))
    try:
        user_id = uuid4()
        await db.execute(
            "INSERT INTO users(id, email, hashed_password) VALUES ($1, 'kept@example.org', 'x')",
            user_id,
        )
        migrate(url, "upgrade", "head")
        assert await db.fetch("SELECT version_num FROM alembic_version") == [(HEAD,)]
        assert await db.fetchval("SELECT id FROM users") == user_id
        for table in ("work_reviews", "has_publications"):
            assert await db.fetchval("SELECT to_regclass($1)", table) is not None
    finally:
        await db.close()


async def test_populated_upgrade_isolation_concurrency_and_rollback(
    health: Domain, referral: Draft
) -> None:
    url = await new_database()
    migrate(url, "upgrade", BASE)
    db = await asyncpg.connect(url.replace("+asyncpg", ""))
    engine = create_async_engine(url)
    try:
        source_id = uuid4()
        await db.execute("INSERT INTO entities(id) VALUES ($1)", uuid4())
        await db.execute("INSERT INTO sources(id) VALUES ($1)", source_id)
        await db.execute("INSERT INTO relations(id, source_id) VALUES ($1,$2)", uuid4(), source_id)
        before = await graph(db)
        await db.execute("""
            CREATE FUNCTION deny_graph_write() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN RAISE EXCEPTION 'active graph write attempted'; END $$;
        """)
        for table in GRAPH_TABLES:
            await db.execute(
                f"CREATE TRIGGER forbid_write BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE "
                f'ON "{table}" FOR EACH STATEMENT EXECUTE FUNCTION deny_graph_write()'
            )
        migrate(url, "upgrade", PROJECTS)
        assert await graph(db) == before
        run = await prepare(async_sessionmaker(engine, expire_on_commit=False), health, referral)
        p = run.project
        results = await asyncio.gather(
            *(run.author.save(p, "H0", run.payload(i), expected=0) for i in [1, 2]),
            return_exceptions=True,
        )
        assert sum(isinstance(r, Conflict) for r in results) == 1
        assert (await run.author.read(p, "H0")).number == 1
        await engine.dispose()
        migrate(url, "upgrade", EXTRACTION)
        await check_dispatch(async_sessionmaker(engine, expire_on_commit=False), health, referral)
        with pytest.raises(DBAPIError, match="immutable workbench history"):
            async with engine.begin() as conn:
                await conn.execute(text("DELETE FROM work_receipts"))
        await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
        await run.worker.read(p, "A0")
        with pytest.raises(PermissionError):
            await run.author.read(p, "A0")
        await run.worker.freeze(p, "A0", expected=1)
        with pytest.raises(PermissionError):
            await run.reviewer.reveal(p)
        seals = await asyncio.gather(*(run.author.freeze(p, "H0", expected=1) for _ in range(2)))
        assert seals[0] == seals[1]
        assert (await run.reviewer.reveal(p)).manual.freeze == seals[0]
        with pytest.raises(DBAPIError, match="immutable workbench history"):
            async with engine.begin() as conn:
                await conn.execute(text("UPDATE work_editions SET digest = 'tampered'"))
        assert await graph(db) == before
        await engine.dispose()
        migrate(url, "upgrade", POLICIES)
        pair = await run.reviewer.reveal(p)
        manual = policy(pair.manual.freeze.snapshot_id, health, referral)
        machine = policy(pair.machine.freeze.snapshot_id, health, referral)
        attempts = await asyncio.gather(
            *(reader(run).record(p, manual, machine, expected=0) for _ in range(2)),
            return_exceptions=True,
        )
        assert attempts.count(1) == 1 and sum(isinstance(a, Conflict) for a in attempts) == 1
        assert await db.fetchval("SELECT count(*) FROM work_policies") == 2
        service = reader(run)
        current = await service.read_evidence(p, "H0", BROAD)
        assert len(current.projection.members) == 3
        assert not (await service.read_evidence(p, "A0", STRICT)).projection.members
        with pytest.raises(DBAPIError, match="immutable workbench history"):
            async with engine.begin() as conn:
                await conn.execute(text("DELETE FROM work_policies"))
        await engine.dispose()
        migrate(url, "upgrade", REVIEWS)
        await check_review(run)
        await engine.dispose()
        migrate(url, "downgrade", POLICIES)
        assert await db.fetchval("SELECT to_regclass('work_reviews')") is None
        assert await db.fetchval("SELECT count(*) FROM work_policies") == 2
        migrate(url, "downgrade", EXTRACTION)
        assert await db.fetchval("SELECT to_regclass('work_policies')") is None
        assert await db.fetchval("SELECT count(*) FROM work_attempts") == 2
        migrate(url, "downgrade", PROJECTS)
        assert await db.fetchval("SELECT to_regclass('work_attempts')") is None
        assert (await run.reviewer.reveal(p)).manual.freeze == seals[0]
        await engine.dispose()
        migrate(url, "downgrade", BASE)
        assert await db.fetchval("SELECT version_num FROM alembic_version") == BASE
        assert await db.fetchval("SELECT to_regclass('work_projects')") is None
        assert await graph(db) == before
        migrate(url, "upgrade", REVIEWS)
        assert await graph(db) == before
    finally:
        await engine.dispose()
        await db.close()
