"""Offline-only KW-11 tests. No key, network access or live ledger required."""

import json
from pathlib import Path
from uuid import uuid4

import httpx
import pytest
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_extraction import Usage
from app.schemas.workbench_project import Manifest
from app.services.workbench_extraction import cost_nano
from app.services.workbench_openai import COUNT_LIMIT, ENDPOINT, RATES, PublicPassages, settings
from scripts.kw11 import CAP_CENTS, REPEATS, initialize, ledger, verify_plan
from scripts.kw11 import run as calibrate
from scripts.kw11_sources import LIMIT_CENTS, SOURCES, source_manifest
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_extraction import proposals
from tests.test_workbench_project import Run, prepare


@pytest.fixture(name="run")
async def calibration_run(db_session: AsyncSession, health: Domain, referral: Draft) -> Run:
    return await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False), health, referral
    )


async def examples(sample: Run) -> list[Manifest]:
    manifest = await sample.owner.manifest(sample.project)
    return [
        manifest.model_copy(
            update={"question": f"Simulated reading {n}", "spending_limit_cents": LIMIT_CENTS}
        )
        for n in range(3)
    ]


async def test_two_independent_passes_then_free_replay(run: Run, tmp_path: Path) -> None:
    manifests = await examples(run)
    calls = []

    def respond(request: httpx.Request) -> httpx.Response:
        incoming = json.loads(request.content)
        assert request.method == "POST"
        calls.append(str(request.url))
        if str(request.url) == ENDPOINT + "/input_tokens":
            return httpx.Response(200, json={"input_tokens": 8000})
        assert str(request.url) == ENDPOINT
        assert incoming["store"] is False
        assert incoming["max_output_tokens"] == 4000
        assert incoming["model"] in RATES
        return httpx.Response(
            200,
            json={
                "model": incoming["model"],
                "status": "completed",
                "service_tier": "default",
                "output": [
                    {
                        "type": "message",
                        "content": [
                            {"type": "output_text", "text": json.dumps(proposals(run.draft))}
                        ],
                    }
                ],
                "usage": {
                    "input_tokens": 8000,
                    "input_tokens_details": {"cached_tokens": 2000},
                    "output_tokens": 1500,
                },
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        provider = PublicPassages(client, str(uuid4()), verify_plan(manifests))
        async with ledger(tmp_path, True) as sessions:
            await initialize(sessions, manifests)
            actual = await calibrate(sessions, manifests, provider)
            assert len(actual) == 18 and len(calls) == 36
            assert len({r["attempt"] for r in actual}) == 18
            assert all(r["state"] == "draft" and r["assertions"] == 3 for r in actual)
            assert actual[0]["cost_nano"] == 27_200_000
        async with ledger(tmp_path, False) as sessions:
            assert await calibrate(sessions, manifests, None) == actual
            assert await calibrate(sessions, manifests, provider) == actual
            assert len(calls) == 36
    with pytest.raises(FileExistsError):
        async with ledger(tmp_path, True):
            pytest.fail("overwrote a previous ledger")


@pytest.mark.parametrize("failure", ["redirect", "too_large", "no_usage", "timeout", "incomplete"])
async def test_no_blind_retry_and_unusable_receipts(run: Run, tmp_path: Path, failure: str) -> None:
    manifests = await examples(run)
    calls = []

    def respond(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        if str(request.url) == ENDPOINT + "/input_tokens":
            return httpx.Response(
                200, json={"input_tokens": COUNT_LIMIT + 1 if failure == "too_large" else 10}
            )
        if failure == "timeout":
            raise httpx.ReadTimeout("offline test")
        if failure == "redirect":
            return httpx.Response(307, headers={"Location": "https://example.invalid/"})
        if failure == "no_usage":
            return httpx.Response(200, json={"status": "completed"})
        return httpx.Response(
            200,
            json={
                "model": next(iter(RATES)),
                "status": "incomplete",
                "service_tier": "default",
                "usage": {
                    "input_tokens": 10,
                    "output_tokens": 1,
                    "input_tokens_details": {"cached_tokens": 0},
                },
            },
        )

    async with (
        httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client,
        ledger(tmp_path, True) as sessions,
    ):
        provider = PublicPassages(client, str(uuid4()), verify_plan(manifests))
        await initialize(sessions, manifests)
        for _ in range(2):
            with pytest.raises(RuntimeError, match="paused"):
                await calibrate(sessions, manifests, provider)
        assert len(calls) == (1 if failure == "too_large" else 2)
        [row] = await calibrate(sessions, manifests, None)
        assert row["assertions"] == 0 and row["reserved_nano"] == 112_000_000
        assert row["cost_nano"] == (30_000 if failure == "incomplete" else None)


def test_pinned_inputs_and_cost_bound(tmp_path: Path) -> None:
    total = 0
    for model in RATES:
        cfg = settings(model)
        total += cost_nano(
            cfg.tariff, Usage(input_tokens=COUNT_LIMIT, output_tokens=cfg.output_limit)
        )
    assert total * len(SOURCES) * REPEATS == 2_112_000_000
    assert LIMIT_CENTS * len(SOURCES) * REPEATS <= CAP_CENTS == 500
    with pytest.raises(ValidationError):
        Usage(input_tokens=10, cached_input_tokens=11, output_tokens=1)
    for name in SOURCES:
        (tmp_path / name).write_bytes(b"untrusted")
        with pytest.raises(ValueError, match="unverified"):
            source_manifest(tmp_path, name)
