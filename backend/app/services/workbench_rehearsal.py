"""Offline RQ07 arithmetic on simulated adjudicated meanings, never on live drafts."""

from typing import Literal

from app.schemas.workbench_domain import Contract, Identifier, unique
from app.services.extraction_evaluation import MatchMetrics


class Exercise(Contract):
    scope: Identifier
    reference: tuple[Identifier, ...]
    manual: tuple[Identifier, ...]
    machine: tuple[Identifier, ...]
    assisted: tuple[Identifier, ...]
    indeterminate: tuple[Identifier, ...] = ()


class Counts(Contract):
    emitted: int
    hits: int
    missed: tuple[Identifier, ...]
    precision: float | None
    recall: float | None


class Rehearsal(Contract):
    purpose: Literal["simulation_only"] = "simulation_only"
    exercise: Exercise
    scores: tuple[tuple[Literal["H0", "A0", "H1"], Counts], ...] = ()
    common: int | None = None
    union: int | None = None
    agreement: float | None = None
    shared_omissions: tuple[Identifier, ...] | None = None


def rehearse(exercise: Exercise) -> Rehearsal:
    """One scope, one ID per meaning. Partial or unsupported proposals need distinct IDs."""
    for arm in (
        exercise.reference,
        exercise.manual,
        exercise.machine,
        exercise.assisted,
        exercise.indeterminate,
    ):
        unique(arm, "normalized meaning")
    if exercise.indeterminate:
        return Rehearsal(exercise=exercise)

    reference = set(exercise.reference)
    manual, machine = set(exercise.manual), set(exercise.machine)
    common = len(manual & machine)
    union = manual | machine

    def score(arm: set[str]) -> Counts:
        missed = reference - arm
        metrics = MatchMetrics(len(reference & arm), len(arm - reference), len(missed))
        return Counts(
            emitted=len(arm),
            hits=metrics.true_positives,
            missed=tuple(sorted(missed)),
            precision=metrics.precision if arm else None,
            recall=metrics.recall if reference else None,
        )

    return Rehearsal(
        exercise=exercise,
        scores=(
            ("H0", score(manual)),
            ("A0", score(machine)),
            ("H1", score(set(exercise.assisted))),
        ),
        common=common,
        union=len(union),
        agreement=common / len(union) if union else None,
        shared_omissions=tuple(sorted(reference - union)),
    )
