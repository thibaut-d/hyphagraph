"""Append-only H1. The source pair, approvals and active graph remain unchanged."""

import csv
import io
import json
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.workbench import WorkAttempt, WorkCharge, WorkProject, WorkReview
from app.schemas.workbench import Assertion, Draft, Hold
from app.schemas.workbench_comparison import Comparison
from app.schemas.workbench_domain import unique
from app.schemas.workbench_project import Manifest
from app.schemas.workbench_review import Change, Command, Event, Journal, ReviewArchive, Unit
from app.services.workbench import check_draft
from app.services.workbench_comparison import WorkbenchComparison
from app.services.workbench_project import Conflict, _digest, _object, _timestamp
from app.services.workbench_reading import _inputs, _latest


def _units(pair: Comparison) -> tuple[dict[str, Unit], dict[str, tuple[Assertion, ...]]]:
    machine = {m.assertion.revision_id: m.assertion for m in pair.machine.members}
    if not pair.manual:
        return (
            {k: Unit(target=k, assertions=(v,)) for k, v in machine.items()},
            {k: (v,) for k, v in machine.items()},
        )
    human = {m.assertion.revision_id: m.assertion for m in pair.manual.members}
    working = {}
    proposals: dict[str, tuple[Assertion, ...]] = {}
    for group in pair.alignments or ():
        working[group.id] = Unit(target=group.id, assertions=tuple(human[k] for k in group.manual))
        proposals[group.id] = tuple(machine[k] for k in group.machine)
    if pair.checklist:
        for missing in (*pair.checklist.gaps, *pair.checklist.unresolved):
            key = "reference:" + missing
            working[key] = Unit(target=key, assertions=())
            proposals[key] = ()
    return working, proposals


def _state(pair: Comparison, events: list[Event]) -> Journal:
    units, _ = _units(pair)
    predecessor = pair.key
    for number, event in enumerate(events, 1):
        change = event.change
        if (
            change.command.comparison != pair.key
            or change.number != number
            or change.predecessor != predecessor
            or change.before != units.get(change.command.target)
            or change.after.target != change.command.target
            or event.digest != _digest(change.model_dump(mode="json"))
        ):
            raise Conflict("corrupt H1 journal")
        units[change.command.target] = change.after
        predecessor = event.digest
    return Journal(
        comparison=pair,
        events=tuple(events),
        working=tuple(units.values()),
        pending=tuple(key for key, unit in units.items() if not unit.resolved),
    )


def _event(row: WorkReview) -> Event:
    change = Change.model_validate(row.payload)
    if row.operation_id != change.command.operation_id or change.number != row.number:
        raise Conflict("corrupt review identity")
    return Event(
        change=change, actor=row.actor_id, at=_timestamp(row.created_at), digest=row.digest
    )


async def _events(db: AsyncSession, project: WorkProject, pair: Comparison) -> list[Event]:
    rows = await db.scalars(
        select(WorkReview)
        .where(WorkReview.project_id == project.id, WorkReview.comparison_key == pair.key)
        .order_by(WorkReview.number)
    )
    return [_event(r) for r in rows]


def _decide(journal: Journal, cmd: Command, manifest: Manifest, base: Draft) -> Change:
    pair = journal.comparison
    original, proposals = _units(pair)
    units = {unit.target: unit for unit in journal.working}
    if cmd.comparison != pair.key or cmd.expected != len(journal.events):
        raise Conflict("stale comparison or revision")
    if cmd.target not in units:
        raise LookupError("unknown review unit")
    before = units[cmd.target]
    if not cmd.reason.strip():
        raise ValueError("reason required")
    if (cmd.action in ("correct", "add")) != (cmd.correction is not None):
        raise ValueError("unexpected or missing correction")
    if (cmd.action == "undo") != (cmd.reverses is not None):
        raise ValueError("unexpected or missing reversal")
    if (cmd.action == "align") != bool(cmd.partition):
        raise ValueError("supply a partition only for alignment")
    ambiguous = any(
        group.id == cmd.target and group.outcome == "indeterminate"
        for group in pair.alignments or ()
    )
    if cmd.action == "align":
        if not ambiguous or before.resolved:
            raise Conflict("only pending indeterminate groups can be aligned")
        for group in cmd.partition:
            if not (group.manual or group.machine):
                raise ValueError("empty correspondence")
        for side, rows in (
            ("manual", original[cmd.target].assertions),
            ("machine", proposals[cmd.target]),
        ):
            ids = [key for group in cmd.partition for key in getattr(group, side)]
            if sorted(ids) != sorted(r.revision_id for r in rows):
                raise Conflict("account for each revision exactly once in its own arm")
        affected = (*original[cmd.target].assertions, *proposals[cmd.target])
        unique(cmd.anchors, "checked anchor")
        if set(cmd.anchors) != {key for item in affected for key in item.anchor_ids}:
            raise Conflict("verify all alignment passages")
        after = before.model_copy(update={"partition": cmd.partition})
    elif cmd.action == "undo":
        latest = next(
            (e.change for e in reversed(journal.events) if e.change.command.target == cmd.target),
            None,
        )
        if not latest or cmd.reverses != latest.number:
            raise Conflict("only the latest decision on this unit can be reversed")
        after = latest.before
    elif cmd.action == "defer":
        after = before.model_copy(update={"resolved": False})
    else:
        selected = original[cmd.target].assertions
        if cmd.action == "accept":
            if ambiguous and (
                not before.partition or any(not g.manual or not g.machine for g in before.partition)
            ):
                raise Conflict("resolve competing correspondences before accepting the group")
            selected = proposals[cmd.target]
            if not selected:
                raise Conflict("no machine proposal")
        if cmd.action == "keep" and not selected:
            raise Conflict("no original to retain")
        if cmd.action == "reject" and pair.manual is None:
            selected = ()
        if cmd.correction:
            if cmd.action == "add" and before.assertions:
                raise Conflict("addition cannot overwrite a unit")
            if cmd.action == "correct" and not before.assertions:
                raise Conflict("no working assertion to correct")
            reserved = {i.revision_id for u in original.values() for i in u.assertions}
            reserved.update(i.revision_id for rows in proposals.values() for i in rows)
            reserved.update(
                i.revision_id for e in journal.events for i in e.change.after.assertions
            )
            if cmd.correction.revision_id in reserved or cmd.correction.origin != "manual":
                raise Conflict("new manual revision required")
            selected = (cmd.correction,)
        unique(cmd.anchors, "checked anchor")
        checked = set(cmd.anchors)
        wanted = {a for i in selected for a in i.anchor_ids}
        if cmd.action == "reject":
            wanted.update(a for i in proposals[cmd.target] for a in i.anchor_ids)
        if not wanted or checked != wanted:
            raise Conflict("verify exactly the affected passages")
        after = Unit(
            target=cmd.target, assertions=selected, resolved=True, partition=before.partition
        )
    units[cmd.target] = after
    chosen = tuple(i for unit in units.values() for i in unit.assertions)
    if chosen:
        draft = base.model_copy(update={"assertions": chosen})
        # Only reviewer-authored corrections with verified anchors count. A manual
        # origin in an imported arm is insufficient, even after an accept/keep.
        confirmed = frozenset(
            c.correction.revision_id
            for c in [*(e.change.command for e in journal.events), cmd]
            if c.correction
        )
        for result in check_draft(draft, manifest.domain, confirmed_exclusivity=confirmed):
            if isinstance(result.scope, Hold):
                raise Conflict(f"{result.scope.reason} {result.scope.field}")
    return Change(
        command=cmd,
        number=cmd.expected + 1,
        before=before,
        after=after,
        predecessor=journal.events[-1].digest if journal.events else pair.key,
    )


class WorkbenchReview(WorkbenchComparison):
    async def decide(
        self, project_id: UUID, scope: str, cmd: Command, *, assisted_only: bool = False
    ) -> Journal:
        async with self._review_session(project_id, assisted_only=assisted_only) as (
            db,
            project,
            arms,
        ):
            pair = await self._comparison(db, project, arms, scope)
            events = await _events(db, project, pair)
            current = _state(pair, events)
            if cmd.correction:
                latest = await _latest(db, pair.machine.snapshot_id)
                if latest is None:
                    raise Conflict("unassessed correction")
                inputs = _inputs(latest)
                if scope != inputs.rules.broad_scope:
                    raise PermissionError("new assertions require documentary review")
                withdrawn = set(inputs.withdrawn_documents)
                if any(
                    a.id in cmd.correction.anchor_ids and a.document_revision_id in withdrawn
                    for a in Manifest.model_validate(project.manifest).anchors
                ):
                    raise Conflict("withdrawn correction source")
            for event in events:
                if event.change.command.operation_id == cmd.operation_id:
                    if event.change.command != cmd:
                        raise Conflict("operation ID reused")
                    return current
            manifest = Manifest.model_validate(project.manifest)
            base = arms["A0"].edition.submission.draft
            change = _decide(current, cmd, manifest, base)
            payload = change.model_dump(mode="json")
            row = WorkReview(
                comparison_key=pair.key,
                number=change.number,
                project_id=project_id,
                actor_id=self.actor_id,
                operation_id=cmd.operation_id,
                payload=payload,
                digest=_digest(payload),
            )
            db.add(row)
            await db.flush()
            return _state(pair, [*events, _event(row)])

    async def journal(
        self, project_id: UUID, scope: str, *, assisted_only: bool = False
    ) -> Journal:
        async with self._review_session(project_id, assisted_only=assisted_only) as (
            db,
            project,
            arms,
        ):
            pair = await self._comparison(db, project, arms, scope)
            return _state(pair, await _events(db, project, pair))

    async def archive(
        self, project_id: UUID, scope: str, expected_key: str, *, assisted_only: bool = False
    ) -> ReviewArchive:
        """Full review archives are only available in the unrestricted documentary scope."""
        async with self._review_session(project_id, assisted_only=assisted_only) as (
            db,
            project,
            arms,
        ):
            pair = await self._comparison(db, project, arms, scope)
            row = await _latest(db, pair.machine.snapshot_id)
            if not row or scope != _inputs(row).rules.broad_scope:
                raise PermissionError("restricted scope cannot export source drafts")
            if pair.key != expected_key:
                raise Conflict("stale comparison")
            costs = await db.execute(
                select(WorkAttempt.id, WorkAttempt.reserved_nano, WorkCharge.cost_nano)
                .outerjoin(WorkCharge, WorkCharge.attempt_id == WorkAttempt.id)
                .where(WorkAttempt.project_id == project_id)
                .order_by(WorkAttempt.id)
            )
            return ReviewArchive(
                manifest=Manifest.model_validate(project.manifest),
                project_id=project_id,
                manual=arms.get("H0"),
                machine=arms["A0"],
                journal=_state(pair, await _events(db, project, pair)),
                charges=tuple((key, reserved, amount) for key, reserved, amount in costs),
            )

    async def replay_archive(
        self, project_id: UUID, scope: str, raw: str, *, assisted_only: bool = False
    ) -> Journal:
        incoming = ReviewArchive.model_validate(json.loads(raw, object_pairs_hook=_object))
        stored = await self.archive(
            project_id, scope, incoming.journal.comparison.key, assisted_only=assisted_only
        )
        if incoming != stored:
            raise Conflict("archive does not match the authorized journal")
        return stored.journal


def _cell(value: str) -> str:
    return (
        "'" + value
        if value.lstrip().startswith(("=", "+", "-", "@")) or value.startswith(("\t", "\r", "\n"))
        else value
    )


def review_csv(archive: ReviewArchive) -> str:
    """Human report only. Restoration always uses the typed archive."""
    stream = io.StringIO(newline="")
    writer = csv.writer(stream, quoting=csv.QUOTE_ALL)
    writer.writerow(
        [
            "simulation",
            "comparison",
            "unit",
            "outcome",
            "number",
            "action",
            "reason",
            "checked",
            "pending",
        ]
    )
    journal = archive.journal
    matches = {a.id: a.outcome for a in journal.comparison.alignments or ()}
    for unit in journal.working:
        events: list[Event | None] = [
            e for e in journal.events if e.change.command.target == unit.target
        ]
        for event in events or [None]:
            cmd = event.change.command if event else None
            writer.writerow(
                [
                    "yes",
                    journal.comparison.key,
                    _cell(unit.target),
                    matches.get(
                        unit.target, "checklist" if journal.comparison.manual else "assisted"
                    ),
                    event.change.number if event else "",
                    cmd.action if cmd else "",
                    _cell(cmd.reason) if cmd else "",
                    " | ".join(cmd.anchors) if cmd else "",
                    not unit.resolved,
                ]
            )
    return stream.getvalue()
