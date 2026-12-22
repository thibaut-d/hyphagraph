"""Project-scoped dispatch with durable reservations. No provider is enabled by default."""

import asyncio
from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.workbench import WorkAttempt, WorkCharge, WorkFreeze, WorkProject, WorkReceipt
from app.schemas.workbench_extraction import (
    AttemptResult,
    Issue,
    Outcome,
    Request,
    Response,
    Retry,
    Settings,
    Tariff,
    Usage,
)
from app.schemas.workbench_project import Manifest
from app.services.workbench_project import Conflict, WorkbenchProjectService, _digest, _timestamp
from app.services.workbench_proposals import assess, build_request

_NANO_PER_CENT = 10_000_000


class Provider(Protocol):
    """Trusted adapter for exactly one bounded call, with internal retries disabled."""

    async def generate(self, request: Request, attempt_id: UUID) -> Response: ...


class BudgetExceeded(Conflict):
    """Insufficient free funds for a new reservation."""


def cost_nano(tariff: Tariff, usage: Usage) -> int:
    cached = usage.cached_input_tokens
    return (
        tariff.input_rate * (usage.input_tokens - cached)
        + (tariff.cached_input_rate or tariff.input_rate) * cached
        + tariff.output_rate * usage.output_tokens
    )


def _key(project_id: UUID, request: Request) -> str:
    # Billing changes cannot invalidate reusable output.
    return _digest(
        [str(project_id), "A0", request.model_dump(mode="json", exclude={"settings": {"tariff"}})]
    )


async def _load(db: AsyncSession, attempt: WorkAttempt) -> AttemptResult:
    request = Request.model_validate(attempt.request)
    if _key(attempt.project_id, request) != attempt.request_key:
        raise Conflict("corrupt extraction request")
    receipt = await db.get(WorkReceipt, attempt.id)
    charge = await db.get(WorkCharge, attempt.id)
    return AttemptResult(
        attempt_id=attempt.id,
        key=attempt.request_key,
        number=attempt.number,
        request=request,
        retry_reason=attempt.retry_reason,
        raw=receipt.raw.decode() if receipt and receipt.raw is not None else None,
        outcome=Outcome.model_validate(receipt.result) if receipt else None,
        usage=Usage.model_validate(receipt.reported)
        if receipt and receipt.reported is not None
        else None,
        reserved_nano=attempt.reserved_nano,
        cost_nano=charge.cost_nano if charge else None,
        settlement=charge.reference if charge else None,
        billed_usage=Usage.model_validate(charge.usage) if charge else None,
    )


@dataclass(frozen=True)
class _Dispatch:
    attempt_id: UUID
    created_at: str
    manifest: Manifest
    request: Request


async def _reserve(
    db: AsyncSession, project: WorkProject, actor_id: UUID, settings: Settings, retry: Retry | None
) -> AttemptResult | _Dispatch:
    manifest = Manifest.model_validate(project.manifest)
    request = build_request(manifest, project.digest, settings)
    key = _key(project.id, request)
    previous = await db.scalar(
        select(WorkAttempt)
        .where(
            WorkAttempt.project_id == project.id,
            WorkAttempt.request_key == key,
        )
        .order_by(WorkAttempt.number.desc())
        .limit(1)
    )
    if previous:
        result = await _load(db, previous)
        if retry is None:
            return result
        if (
            retry.previous_attempt != previous.id
            or result.cost_nano is None
            or not result.outcome
            or result.outcome.status == "draft"
        ):
            raise Conflict("retry requires the latest settled unsuccessful attempt")
    elif retry:
        raise Conflict("no matching prior attempt")
    if await db.get(WorkFreeze, (project.id, "A0")) is not None:
        raise Conflict("machine arm already frozen")
    # Require a conservative transport bound even before provider-side token accounting.
    if len(request.prompt.encode()) > settings.input_limit:
        raise Conflict("prompt exceeds configured input bound")
    upper = cost_nano(
        settings.tariff,
        Usage(input_tokens=settings.input_limit, output_tokens=settings.output_limit),
    )
    spent = await db.scalar(
        select(func.sum(func.coalesce(WorkCharge.cost_nano, WorkAttempt.reserved_nano)))
        .select_from(WorkAttempt)
        .outerjoin(WorkCharge, WorkCharge.attempt_id == WorkAttempt.id)
        .where(WorkAttempt.project_id == project.id)
    )
    if (spent or 0) + upper > manifest.spending_limit_cents * _NANO_PER_CENT:
        raise BudgetExceeded("insufficient remaining project budget")
    row = WorkAttempt(
        project_id=project.id,
        actor_id=actor_id,
        request_key=key,
        number=previous.number + 1 if previous else 1,
        retry_reason=retry.reason if retry else None,
        request=request.model_dump(mode="json"),
        reserved_nano=upper,
    )
    db.add(row)
    await db.flush()
    return _Dispatch(row.id, _timestamp(row.created_at).isoformat(), manifest, request)


class WorkbenchExtraction(WorkbenchProjectService):
    """The host supplies the authenticated principal, trusted model settings and adapter."""

    async def replay(self, project_id: UUID, attempt_id: UUID) -> AttemptResult:
        async with self._access(project_id, "extraction:read", "worker") as (db, _):
            row = await db.get(WorkAttempt, attempt_id)
            if row is None or row.project_id != project_id:
                raise LookupError("unknown attempt")
            return await _load(db, row)

    async def extract(
        self,
        project_id: UUID,
        settings: Settings,
        provider: Provider,
        *,
        retry: Retry | None = None,
    ) -> AttemptResult:
        async with self._access(project_id, "extraction:reserve", "worker") as (db, project):
            task = await _reserve(db, project, self.actor_id, settings, retry)
        if isinstance(task, AttemptResult):
            return task

        # No open database transaction during remote work. Cancellation or process loss
        # leaves an outstanding reservation, never an implicit free retry.
        response = None
        try:
            response = await asyncio.wait_for(
                provider.generate(task.request, task.attempt_id), timeout=120
            )
        except TimeoutError:
            outcome = Outcome(status="timeout")
        except Exception as error:
            # Provider tracebacks can contain credentials. Persist only the failure category.
            outcome = Outcome(
                status="provider_error", issues=(Issue(row=None, reason=type(error).__name__),)
            )
        else:
            usage = response.usage
            if usage and (
                usage.input_tokens > settings.input_limit
                or usage.output_tokens > settings.output_limit
            ):
                # Keep the actual charge even when the adapter violates its contract.
                outcome = Outcome(
                    status="held",
                    issues=(Issue(row=None, reason="provider exceeded token limits"),),
                )
            else:
                outcome = assess(
                    response.raw, task.manifest, project_id, task.attempt_id, task.created_at
                )
        # Finish accounting even if the worker has since lost access. Release output only
        # through a fresh authorization check.
        async with self.sessions.begin() as db:
            usage = response.usage if response else None
            db.add(
                WorkReceipt(
                    attempt_id=task.attempt_id,
                    raw=response.raw.encode() if response else None,
                    reported=usage.model_dump(mode="json") if usage else None,
                    result=outcome.model_dump(mode="json"),
                )
            )
            await db.flush()
            if usage is not None:
                db.add(
                    WorkCharge(
                        attempt_id=task.attempt_id,
                        actor_id=self.actor_id,
                        cost_nano=cost_nano(settings.tariff, usage),
                        usage=usage.model_dump(mode="json"),
                        reference="provider",
                    )
                )
        return await self.replay(project_id, task.attempt_id)

    async def reconcile(
        self, project_id: UUID, attempt_id: UUID, usage: Usage, reference: str
    ) -> None:
        """Settle an uncertain receipt once against independently confirmed billing."""
        async with self._access(project_id, "extraction:settle", "coordinator") as (db, _):
            attempt = await db.get(WorkAttempt, attempt_id)
            if not attempt or attempt.project_id != project_id:
                raise LookupError("unknown attempt")
            if not reference.strip() or await db.get(WorkReceipt, attempt_id) is None:
                raise Conflict("settlement requires a terminal receipt and billing reference")
            if await db.get(WorkCharge, attempt_id) is not None:
                raise Conflict("attempt already settled")
            tariff = Request.model_validate(attempt.request).settings.tariff
            db.add(
                WorkCharge(
                    attempt_id=attempt_id,
                    actor_id=self.actor_id,
                    cost_nano=cost_nano(tariff, usage),
                    usage=usage.model_dump(mode="json"),
                    reference=f"confirmed:{reference}",
                )
            )
