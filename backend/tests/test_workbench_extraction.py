"""Offline A0 extraction and spend controls. All prices and proposals are simulated."""

import json
from dataclasses import dataclass, field
from datetime import date
from typing import Any
from uuid import UUID

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.workbench import WorkCharge, WorkReceipt
from app.schemas.workbench import Draft, Finding, Guidance, Rule, Step
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_extraction import Request, Response, Retry, Settings, Tariff, Usage
from app.services.workbench_extraction import BudgetExceeded, WorkbenchExtraction, cost_nano
from app.services.workbench_project import Conflict
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_contracts import sample
from tests.test_workbench_project import Run, prepare

SETTINGS = Settings(
    model="sim:extractor",
    input_limit=60_000,
    output_limit=2_000,
    temperature=0,
    tariff=Tariff(
        version="sim:rate",
        effective=date(2026, 1, 1),
        currency="USD",
        input_rate=2500,
        output_rate=15000,
    ),
)
SECOND = SETTINGS.model_copy(update={"temperature": 0.1})
REPORTED = Usage(input_tokens=12_000, output_tokens=2_000)
ZERO = Usage(input_tokens=0, output_tokens=0)


def proposals(draft: Draft) -> list[dict[str, Any]]:
    return [
        item.model_dump(
            mode="json", exclude={"origin", "creator_id", "created_at", "parent_revision_id"}
        )
        for item in draft.assertions
    ]


@dataclass
class Simulated:
    raw: str
    usage: Usage | None = REPORTED
    failure: Exception | None = None
    calls: list[UUID] = field(default_factory=list)

    async def generate(self, request: Request, attempt_id: UUID) -> Response:
        self.calls.append(attempt_id)
        if self.failure:
            raise self.failure
        return Response(raw=self.raw, usage=self.usage)


@pytest.fixture
async def funded(db_session: AsyncSession, health: Domain, referral: Draft) -> Run:
    return await prepare(
        async_sessionmaker(db_session.bind, expire_on_commit=False),
        health,
        referral,
        budget_cents=18,
    )


def worker(run: Run) -> WorkbenchExtraction:
    return WorkbenchExtraction(run.worker.sessions, run.worker.actor_id)


async def test_exact_referral_replay_and_separate_page_checks(funded: Run) -> None:
    p, service = funded.project, worker(funded)
    provider = Simulated(json.dumps(proposals(funded.draft)))
    result = await service.extract(p, SETTINGS, provider)
    assert result.raw == provider.raw and result.usage == REPORTED
    assert result.reserved_nano == 180_000_000
    assert result.cost_nano == cost_nano(SETTINGS.tariff, REPORTED) == 60_000_000
    assert result.outcome and result.outcome.submission
    assert "standalone recommendations" in result.request.prompt
    assert "criterion for screening" in result.request.prompt
    assert "sim:R17-1" not in result.request.prompt
    proposed = result.outcome.submission
    root, letter, form = proposed.draft.assertions
    assert isinstance(root, Guidance) and root.modality == "may"
    assert root.creator_id == f"attempt:{result.attempt_id}"
    assert (
        isinstance(letter, Step)
        and letter.applies_to
        and letter.applies_to.option_ids == ("h:specialist",)
    )
    assert isinstance(form, Step) and form.applies_to and form.applies_to.option_ids == ("h:sdc",)
    assert await worker(funded).extract(p, SETTINGS, provider) == result
    assert await service.replay(p, result.attempt_id) == result
    assert provider.calls == [result.attempt_id]
    with pytest.raises(LookupError):
        await service.read(p, "A0")
    edition = await service.save(p, "A0", proposed.model_dump_json(), expected=0)
    assert edition.gaps and edition.gaps[0].startswith("missing")
    with pytest.raises(Conflict, match="incomplete"):
        await service.freeze(p, "A0", expected=1)
    with pytest.raises(BudgetExceeded):
        await service.extract(p, SECOND, provider)
    assert len(provider.calls) == 1


@pytest.mark.parametrize(
    ("field_name", "bad", "reason"),
    [
        ("kind", None, "missing_kind"),
        ("kind", "advice", "unsupported_kind"),
        ("anchor_ids", ["sim:foreign"], "unknown or non-text"),
        ("original_wording", "The physician must", "differs from cited"),
        ("origin", "manual", "server-owned"),
        ("applies_to", {"revision_id": "sim:R17-1", "option_ids": ["h:other"]}, "outside"),
    ],
)
async def test_bad_rows_hold_the_batch_and_preserve_raw(
    funded: Run,
    field_name: str,
    bad: object,
    reason: str,
) -> None:
    rows = proposals(funded.draft)
    rows[1][field_name] = bad
    provider = Simulated(json.dumps(rows))
    result = await worker(funded).extract(funded.project, SETTINGS, provider)
    assert result.outcome and result.outcome.status == "held" and not result.outcome.submission
    assert reason in result.outcome.issues[0].reason
    assert result.raw == provider.raw
    assert result.cost_nano == 60_000_000


async def test_screening_criterion_and_measured_result_remain_distinct(
    db_session: AsyncSession,
    health: Domain,
) -> None:
    config = health.model_dump(mode="json")
    config["concepts"].append({"id": "h:score", "label": "Score"})
    for kind in ("criterion", "finding"):
        config["predicates"].append(
            {
                "kind": kind,
                "id": f"h:{kind}",
                "label": kind,
                "roles": [{"role": "h:subject", "allowed": ["h:physician"]}],
                "outcomes": [{"concept": "h:score", "unit": "unit:point"}]
                if kind == "finding"
                else [],
            }
        )
    domain = Domain.model_validate(config)
    passages = (
        "This screening criterion concerns refractory pain.",
        "A change in score was reported.",
    )
    rows = [
        {
            "kind": kind,
            "predicate": f"h:{kind}",
            "roles": [{"role": "h:subject", "concept": "h:physician"}],
            "anchor_ids": [f"sim:excerpt:{n}"],
            "original_wording": passages[n],
            "assertion_id": f"sim:{kind}",
            "revision_id": f"sim:{kind}-1",
            **(
                {"guard": {"op": "condition", "concept": "h:refractory_pain"}}
                if n == 0
                else {"direction": "supports", "outcome": "h:score", "unit": "unit:point"}
            ),
        }
        for n, kind in enumerate(("criterion", "finding"))
    ]
    draft = sample(
        domain,
        [
            {
                **r,
                "origin": "extracted",
                "creator_id": "sim:fixture",
                "created_at": "2026-01-01T00:00:00Z",
            }
            for r in rows
        ],
        passages,
    )
    run = await prepare(async_sessionmaker(db_session.bind), domain, draft, budget_cents=18)
    result = await worker(run).extract(run.project, SETTINGS, Simulated(json.dumps(rows)))
    assert result.outcome and result.outcome.submission
    criterion, finding = result.outcome.submission.draft.assertions
    assert isinstance(criterion, Rule) and criterion.kind == "criterion"
    assert isinstance(finding, Finding) and finding.direction == "supports"


async def test_table_cannot_be_resolved_as_text(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    data = referral.model_dump(mode="json")
    data["anchors"][0]["location"] = {
        "kind": "table",
        "row": 1,
        "column": 2,
        "headers": ["Count"],
        "unit": "unit:count",
        "value": "5",
    }
    draft = Draft.model_validate(data)
    run = await prepare(async_sessionmaker(db_session.bind), health, draft, budget_cents=18)
    result = await worker(run).extract(
        run.project, SETTINGS, Simulated(json.dumps(proposals(draft)))
    )
    assert result.outcome and result.outcome.status == "held"
    assert result.outcome.issues[0].row == 0
    assert "non-text" in result.outcome.issues[0].reason


async def test_limit_breach_holds_output_and_records_full_charge(funded: Run) -> None:
    service, p = worker(funded), funded.project
    usage = Usage(input_tokens=SETTINGS.input_limit, output_tokens=SETTINGS.output_limit + 1)
    provider = Simulated(json.dumps(proposals(funded.draft)), usage=usage)
    result = await service.extract(p, SETTINGS, provider)
    assert result.outcome and result.outcome.status == "held"
    assert result.cost_nano == cost_nano(SETTINGS.tariff, usage) > result.reserved_nano
    assert result.raw == provider.raw and result.billed_usage == usage
    with pytest.raises(BudgetExceeded):
        await service.extract(p, SECOND, provider)
    assert len(provider.calls) == 1


async def test_unreported_usage_stays_reserved_even_for_bad_json(funded: Run) -> None:
    service, p = worker(funded), funded.project
    provider = Simulated('[{"kind":"criterion","kind":"finding"}]', usage=None)
    first = await service.extract(p, SETTINGS, provider)
    assert first.outcome and first.outcome.status == "held"
    assert first.raw == provider.raw and first.usage is None and first.cost_nano is None
    assert await service.extract(p, SETTINGS, provider) == first
    with pytest.raises(BudgetExceeded):
        await service.extract(p, SECOND, provider)
    assert len(provider.calls) == 1


@pytest.mark.parametrize("failure", [TimeoutError(), RuntimeError("private diagnostic")])
async def test_failure_requires_settlement_and_explicit_retry(
    funded: Run, failure: Exception
) -> None:
    p, service = funded.project, worker(funded)
    provider = Simulated(json.dumps(proposals(funded.draft)), failure=failure)
    first = await service.extract(p, SETTINGS, provider)
    assert first.outcome and first.outcome.status in ("timeout", "provider_error")
    assert "private diagnostic" not in first.model_dump_json()
    retry = Retry(previous_attempt=first.attempt_id, reason="confirmed no charge")
    assert await service.extract(p, SETTINGS, provider) == first
    with pytest.raises(Conflict, match="settled"):
        await service.extract(p, SETTINGS, provider, retry=retry)
    with pytest.raises(PermissionError):
        await service.reconcile(p, first.attempt_id, ZERO, "sim:bill")
    owner = WorkbenchExtraction(service.sessions, funded.owner.actor_id)
    await owner.reconcile(p, first.attempt_id, ZERO, "sim:bill")
    with pytest.raises(Conflict, match="already settled"):
        await owner.reconcile(p, first.attempt_id, ZERO, "sim:bill")
    settled = await service.replay(p, first.attempt_id)
    assert settled.usage is None and settled.billed_usage == ZERO and settled.cost_nano == 0
    provider.failure = None
    provider.usage = ZERO
    second = await service.extract(p, SETTINGS, provider, retry=retry)
    assert second.number == 2 and second.key == first.key and second.usage == ZERO
    assert second.cost_nano == 0 and second.retry_reason == retry.reason
    with pytest.raises(Conflict):
        await service.extract(p, SETTINGS, provider, retry=retry)
    assert provider.calls == [first.attempt_id, second.attempt_id]


async def test_blind_access_and_revocation_during_dispatch(funded: Run) -> None:
    p, service = funded.project, worker(funded)
    author = WorkbenchExtraction(service.sessions, funded.author.actor_id)
    provider = Simulated("[]")
    with pytest.raises(PermissionError):
        await author.extract(p, SETTINGS, provider)
    assert not provider.calls

    class RevokingProvider:
        async def generate(self, request: Request, attempt_id: UUID) -> Response:
            await funded.owner.revoke(p, funded.worker.actor_id)
            return await provider.generate(request, attempt_id)

    with pytest.raises(PermissionError):
        await service.extract(p, SETTINGS, RevokingProvider())
    [attempt] = provider.calls
    for principal in (author, service):
        with pytest.raises(PermissionError):
            await principal.replay(p, attempt)
    async with service.sessions() as db:
        assert await db.get(WorkReceipt, attempt) is not None
        assert await db.scalar(select(WorkCharge.cost_nano)) == 60_000_000


async def test_input_bound_and_zero_budget_prevent_calls(
    db_session: AsyncSession,
    health: Domain,
    referral: Draft,
) -> None:
    run = await prepare(async_sessionmaker(db_session.bind), health, referral)
    provider = Simulated("[]")
    with pytest.raises(Conflict, match="input bound"):
        await worker(run).extract(
            run.project, SETTINGS.model_copy(update={"input_limit": 1}), provider
        )
    with pytest.raises(BudgetExceeded):
        await worker(run).extract(run.project, SETTINGS, provider)
    assert not provider.calls
