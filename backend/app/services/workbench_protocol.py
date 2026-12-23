"""Protocol rehearsal only. No independence or human productivity claim is inferred."""

from typing import Literal

from pydantic import Field

from app.schemas.workbench import Index
from app.schemas.workbench_domain import Contract, Identifier, unique
from app.services.workbench_rehearsal import Exercise, Rehearsal, rehearse


class Adjudicated(Contract):
    passage: Identifier
    units: Exercise
    corrected: tuple[Identifier, ...]
    rejected: tuple[Identifier, ...]
    residual_critical: tuple[Identifier, ...]


class Session(Contract):
    lot: Identifier
    passages: tuple[Identifier, ...] = Field(min_length=1)
    reader: Identifier
    scorer: Identifier
    order: Literal[1, 2]
    mode: Literal["manual", "assisted"]
    preparation: Index
    verification: Index
    correction: Index
    arbitration: Index
    integration: Index
    elapsed: Index
    interruptions: Index
    # Result of a separate quality reading under a predeclared rule.
    quality: Literal["meets_target", "below_target", "pending"]

    @property
    def active(self) -> int:
        return (
            self.preparation
            + self.verification
            + self.correction
            + self.arbitration
            + self.integration
        )


class Protocol(Contract):
    tuning: tuple[Identifier, ...]
    author: Identifier
    reference_readers: tuple[Identifier, Identifier]
    adjudicator: Identifier
    fidelity: tuple[Adjudicated, ...] = Field(min_length=1)
    sessions: tuple[Session, Session, Session, Session]


class PairTime(Contract):
    lot: Identifier
    manual: Session
    assisted: Session
    manual_active_seconds: Index
    assisted_active_seconds: Index
    active_difference_seconds: int | None


class UnitReport(Contract):
    raw: Adjudicated
    scores: Rehearsal
    confirmed_machine_only: tuple[Identifier, ...] | None


class Report(Contract):
    purpose: Literal["simulation_only"] = "simulation_only"
    protocol: Protocol
    units: tuple[UnitReport, ...]
    paired: tuple[PairTime, ...]


def evaluate(protocol: Protocol) -> Report:
    unique((protocol.author, *protocol.reference_readers, protocol.adjudicator), "reference role")
    seen = set(protocol.tuning)
    reports = []
    for row in protocol.fidelity:
        if row.passage in seen:
            raise ValueError("repeated or tuning passage")
        seen.add(row.passage)
        u = row.units
        results = rehearse(u)
        unique((*row.corrected, *row.rejected), "machine disposition")
        if not set((*row.corrected, *row.rejected)) <= set(u.machine):
            raise ValueError("unknown machine disposition")
        unique(row.residual_critical, "critical residual")
        if not set(row.residual_critical) <= set(u.reference).symmetric_difference(u.assisted):
            raise ValueError("critical residual outside final differences")
        additions = (set(u.reference) & set(u.machine)) - set(u.manual)
        reports.append(
            UnitReport(
                raw=row,
                scores=results,
                confirmed_machine_only=None if u.indeterminate else tuple(sorted(additions)),
            )
        )
    readers = {s.reader for s in protocol.sessions}
    lots = {s.lot for s in protocol.sessions}
    if len(readers) != 2 or len(lots) != 2:
        raise ValueError("need two readers and two matched lots")
    for reader in readers:
        sessions = [s for s in protocol.sessions if s.reader == reader]
        if (
            len(sessions) != 2
            or {s.order for s in sessions} != {1, 2}
            or len({s.mode for s in sessions}) != 2
        ):
            raise ValueError("invalid crossover")
    pairs = []
    for lot in sorted(lots):
        runs = [s for s in protocol.sessions if s.lot == lot]
        if (
            len(runs) != 2
            or len({s.reader for s in runs}) != 2
            or len({s.mode for s in runs}) != 2
            or len({s.order for s in runs}) != 1
        ):
            raise ValueError("unmatched lot or order")
        for session in runs:
            unique(session.passages, "passage")
            if session.scorer in readers or set(session.passages) != set(runs[0].passages):
                raise ValueError("non-independent scoring or different material")
            if session.elapsed < session.active + session.interruptions or session.active == 0:
                raise ValueError("invalid elapsed or active seconds")
        if seen.intersection(runs[0].passages):
            raise ValueError("material reused across lots or protocols")
        seen.update(runs[0].passages)
        manual, assisted = sorted(runs, key=lambda s: s.mode != "manual")
        comparable = manual.quality == assisted.quality == "meets_target"
        pairs.append(
            PairTime(
                lot=lot,
                manual=manual,
                assisted=assisted,
                manual_active_seconds=manual.active,
                assisted_active_seconds=assisted.active,
                active_difference_seconds=assisted.active - manual.active if comparable else None,
            )
        )
    return Report(protocol=protocol, units=tuple(reports), paired=tuple(pairs))
