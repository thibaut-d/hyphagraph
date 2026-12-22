"""Reviewer-only current readings and replay after independent double freeze."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.workbench import WorkPolicy
from app.schemas.workbench_policy import PolicyInput, Projection, Reading, ReadingArm, StoredPolicy
from app.schemas.workbench_project import Manifest
from app.services.workbench_policy import select_members
from app.services.workbench_project import Conflict, WorkbenchProjectService, _digest, _timestamp
from app.services.workbench_scoring import estimates

CALCULATION = "workbench.eligibility.1+claims.1"


async def _latest(db: AsyncSession, snapshot: UUID) -> WorkPolicy | None:
    row: WorkPolicy | None = await db.scalar(
        select(WorkPolicy)
        .where(WorkPolicy.snapshot_id == snapshot)
        .order_by(WorkPolicy.number.desc())
        .limit(1)
    )
    return row


def _inputs(row: WorkPolicy) -> PolicyInput:
    record = StoredPolicy.model_validate(row.payload)
    if record.calculation != CALCULATION:
        raise Conflict("recorded calculation version unavailable")
    inputs = record.inputs
    if inputs.snapshot_id != row.snapshot_id or _digest(row.payload) != row.digest:
        raise Conflict("corrupt policy inputs")
    return inputs


class WorkbenchReading(WorkbenchProjectService):
    """The host supplies trusted policy inputs. No request may choose its own grades."""

    _cached: Reading | None = None

    async def record(
        self, project_id: UUID, manual: PolicyInput, machine: PolicyInput, *, expected: int
    ) -> int:
        """One paired assessment round prevents a withdrawal from leaving one arm current."""
        async with self._revealed(project_id) as (db, project, pair):
            manual = PolicyInput.model_validate(manual)
            machine = PolicyInput.model_validate(machine)
            manifest = Manifest.model_validate(project.manifest)
            if manual.rules != machine.rules or set(manual.withdrawn_documents) != set(
                machine.withdrawn_documents
            ):
                raise Conflict("both arms require the same policy and source withdrawals")
            rules = manual.rules
            if manifest.evidence_scope not in (rules.broad_scope, rules.strict_scope):
                raise Conflict("manifest scope unavailable")
            for frozen, inputs in ((pair.manual, manual), (pair.machine, machine)):
                snapshot = frozen.freeze.snapshot_id
                if inputs.snapshot_id != snapshot:
                    raise Conflict("foreign policy snapshot")
                latest = await _latest(db, snapshot)
                if expected != (latest.number if latest else 0):
                    raise Conflict("stale policy round")
                if latest:
                    previous = _inputs(latest)
                    if previous.rules != rules:
                        history = await db.scalars(
                            select(WorkPolicy).where(WorkPolicy.snapshot_id == snapshot)
                        )
                        for prior in history:
                            old = _inputs(prior).rules
                            if old.version == rules.version and old != rules:
                                raise Conflict("changed rules require a new version")
                    retired = {
                        a.revision_id
                        for a in previous.assessments
                        if a.status in ("withdrawn", "superseded")
                    }
                    if not retired.issubset(
                        a.revision_id
                        for a in inputs.assessments
                        if a.status in ("withdrawn", "superseded")
                    ):
                        raise Conflict("retired revision cannot be reinstated")
                    if not set(previous.withdrawn_documents).issubset(inputs.withdrawn_documents):
                        raise Conflict("withdrawal cannot be silently reversed")
                elif rules.version != manifest.policy_version:
                    raise Conflict("initial policy differs from manifest")
                for scope in (rules.broad_scope, rules.strict_scope):
                    _, members, scopes = select_members(
                        frozen.edition.submission.draft, manifest.domain, inputs, scope
                    )
                    estimates(members, scopes)
                payload = StoredPolicy(calculation=CALCULATION, inputs=inputs).model_dump(
                    mode="json"
                )
                db.add(
                    WorkPolicy(
                        snapshot_id=snapshot,
                        number=expected + 1,
                        actor_id=self.actor_id,
                        payload=payload,
                        digest=_digest(payload),
                    )
                )
            return expected + 1

    async def read_evidence(
        self, project_id: UUID, arm: ReadingArm, scope: str, *, number: int | None = None
    ) -> Reading:
        """Always reauthorize and resolve the current decision before consulting the cache."""
        async with self._revealed(project_id) as (db, project, pair):
            if arm not in ("H0", "A0"):
                raise PermissionError("unsupported reading arm")
            frozen = pair.manual if arm == "H0" else pair.machine
            snapshot = frozen.freeze.snapshot_id
            latest = await _latest(db, snapshot)
            if latest is None:
                raise LookupError("unassessed snapshot")
            row = latest if number is None else await db.get(WorkPolicy, (snapshot, number))
            if row is None:
                raise LookupError("unknown policy round")
            inputs = _inputs(row)
            key = _digest(
                [
                    "reviewer",
                    str(self.actor_id),
                    str(project.id),
                    project.digest,
                    arm,
                    str(snapshot),
                    frozen.freeze.digest,
                    row.number,
                    row.digest,
                    scope,
                    CALCULATION,
                ]
            )
            historical = latest.number != row.number
            if not historical and self._cached and self._cached.projection.key == key:
                return self._cached
            manifest = Manifest.model_validate(project.manifest)
            decisions, members, scopes = select_members(
                frozen.edition.submission.draft, manifest.domain, inputs, scope
            )
            result = Reading(
                projection=Projection(
                    key=key,
                    snapshot_id=snapshot,
                    number=row.number,
                    policy_version=inputs.rules.version,
                    calculation_version=CALCULATION,
                    evidence_scope=scope,
                    members=members,
                    estimates=estimates(members, scopes),
                ),
                decisions=decisions,
                inputs=inputs,
                reviewer_id=row.actor_id,
                recorded_at=_timestamp(row.created_at),
                warning="superseded" if historical else None,
            )
            if not historical:
                self._cached = result
            return result

    async def export(
        self, project_id: UUID, arm: ReadingArm, scope: str, *, expected_key: str
    ) -> Projection:
        """A compact consumer sees only the current admitted graph and its calculations."""
        current = await self.read_evidence(project_id, arm, scope)
        if current.projection.key != expected_key:
            raise Conflict("stale or mismatched projection")
        return current.projection
