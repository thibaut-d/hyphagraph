import pytest

from app.services.workbench_protocol import Adjudicated, Protocol, Session, evaluate
from app.services.workbench_rehearsal import Exercise


def demo() -> Protocol:
    return Protocol.model_validate(
        dict(
            tuning=("sim:tuning",),
            author="sim:author",
            reference_readers=("sim:r1", "sim:r2"),
            adjudicator="sim:judge",
            fidelity=(
                Adjudicated(
                    passage="sim:source",
                    units=Exercise(
                        scope="sim:point",
                        reference=("sim:a", "sim:b", "sim:c"),
                        manual=("sim:a",),
                        machine=("sim:b", "sim:partial", "sim:wrong"),
                        assisted=("sim:a", "sim:b"),
                    ),
                    corrected=("sim:partial",),
                    rejected=("sim:wrong",),
                    residual_critical=("sim:c",),
                ),
                Adjudicated(
                    passage="sim:empty",
                    units=Exercise(
                        scope="sim:none", reference=(), manual=(), machine=(), assisted=()
                    ),
                    corrected=(),
                    rejected=(),
                    residual_critical=(),
                ),
            ),
            sessions=tuple(
                Session.model_validate(
                    dict(
                        lot=f"sim:lot{n}",
                        passages=[f"sim:p{n}"],
                        reader=f"sim:{reader}",
                        scorer="sim:third",
                        order=n,
                        mode="manual" if reader == n else "assisted",
                        preparation=120,
                        verification=50,
                        correction=30 if reader == n else 20,
                        arbitration=10,
                        integration=5,
                        elapsed=250,
                        interruptions=12,
                        quality="meets_target" if n == 1 else "pending",
                    )
                )
                for n in (1, 2)
                for reader in (1, 2)
            ),
        )
    )


def test_fidelity_and_timing_remain_separate() -> None:
    data = demo()
    report = evaluate(data)
    row, empty = report.units
    assert row.scores.shared_omissions == ("sim:c",) and row.confirmed_machine_only == ("sim:b",)
    assert dict(row.scores.scores)["A0"].precision == 1 / 3
    assert empty.scores.agreement is None and empty.confirmed_machine_only == ()
    assert [p.active_difference_seconds for p in report.paired] == [-10, None]
    assert report.paired[0].manual_active_seconds == 215 and report.paired[0].manual.elapsed == 250
    raw = row.raw.model_copy(
        update={"units": row.raw.units.model_copy(update={"indeterminate": ("sim:wrong",)})}
    )
    held = evaluate(data.model_copy(update={"fidelity": (raw,)})).units[0]
    assert held.confirmed_machine_only is None and not held.scores.scores


@pytest.mark.parametrize(
    "change",
    [
        {"scorer": "sim:2"},
        {"order": 2},
        {"mode": "assisted"},
        {"elapsed": 210},
        {"passages": ("sim:source",)},
    ],
)
def test_unmatched_sessions_are_rejected(change: dict[str, object]) -> None:
    data = demo()
    first = data.sessions[0].model_copy(update=change)
    with pytest.raises(ValueError):
        evaluate(data.model_copy(update={"sessions": (first, *data.sessions[1:])}))


@pytest.mark.parametrize(
    ("change", "reason"),
    [
        ({"rejected": ("sim:partial",)}, "machine disposition"),
        ({"corrected": ("sim:absent",)}, "unknown machine disposition"),
        ({"residual_critical": ("sim:a",)}, "critical residual outside final differences"),
    ],
)
def test_disposition_and_residuals_must_link_to_raw_units(
    change: dict[str, object], reason: str
) -> None:
    data = demo()
    row = data.fidelity[0].model_copy(update=change)
    with pytest.raises(ValueError, match=reason):
        evaluate(data.model_copy(update={"fidelity": (row,)}))


def test_matched_material_cannot_reappear_in_another_lot() -> None:
    data = demo()
    sessions = tuple(s.model_copy(update={"passages": ("sim:reused",)}) for s in data.sessions)
    with pytest.raises(ValueError, match="material reused"):
        evaluate(data.model_copy(update={"sessions": sessions}))


def test_failed_quality_gate_retains_times_without_computing_a_difference() -> None:
    data = demo()
    first = data.sessions[0].model_copy(update={"quality": "below_target"})
    result = evaluate(data.model_copy(update={"sessions": (first, *data.sessions[1:])}))
    pair = result.paired[0]
    assert pair.manual_active_seconds == 215 and pair.assisted_active_seconds == 205
    assert pair.active_difference_seconds is None


def test_tuning_material_and_conflicting_assignments_rejected() -> None:
    data = demo()
    for change in ({"author": "sim:r1"}, {"tuning": ("sim:source",)}, {"tuning": ("sim:p1",)}):
        with pytest.raises(ValueError):
            evaluate(data.model_copy(update=change))
