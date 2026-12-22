"""Only pre-adjudicated synthetic meanings enter this calculation."""

import pytest

from app.services.workbench_rehearsal import Exercise, rehearse


def test_strict_example_and_shared_omissions() -> None:
    expected = tuple(f"sim:{i}" for i in range(10))
    example = Exercise(
        scope="sim:example",
        reference=expected,
        manual=expected[:9],
        machine=(*expected[:8], "sim:partial"),
        assisted=expected,
    )
    result = rehearse(example)
    assert result.purpose == "simulation_only"
    arms = dict(result.scores)
    assert arms["A0"].precision == 8 / 9
    assert arms["A0"].recall == 8 / 10
    assert arms["A0"].missed == ("sim:8", "sim:9")
    assert result.agreement == 8 / 10
    assert result.shared_omissions == ("sim:9",)
    assert arms["H1"].hits == 10
    pending = rehearse(example.model_copy(update={"indeterminate": ("sim:partial",)}))
    assert not pending.scores and pending.agreement is None and pending.shared_omissions is None
    with pytest.raises(ValueError, match="duplicate"):
        rehearse(example.model_copy(update={"manual": ("sim:0", "sim:0")}))


def test_unavailable_is_distinct_from_zero() -> None:
    empty = Exercise(scope="sim:empty", reference=(), manual=(), machine=(), assisted=())
    result = rehearse(empty)
    assert result.agreement is None
    assert all(c.precision is None and c.recall is None for _, c in result.scores)
    no_reference = rehearse(empty.model_copy(update={"machine": ("sim:unsupported",)}))
    score = dict(no_reference.scores)["A0"]
    assert score.precision == 0 and score.recall is None
    no_proposals = rehearse(empty.model_copy(update={"reference": ("sim:missing",)}))
    score = dict(no_proposals.scores)["A0"]
    assert score.precision is None and score.recall == 0
