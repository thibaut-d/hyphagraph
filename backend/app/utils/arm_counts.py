"""
Risk difference between two arms, computed from the counts a source prints.

The model copies the counts; this module does the arithmetic, so a reader can
recompute the result from the quoted passage.
"""
import math
import re

METHOD = "newcombe_wilson_95"
_Z_95 = 1.959963984540054

# Whole numbers, with optional comma thousands. Percentages and decimals are not counts.
_COUNT_PATTERN = re.compile(
    r"(?<![\d.,])(?:\d{1,3}(?:,\d{3})+|\d+)(?![\d%])(?!\.\d)(?!,\d{3}(?!\d))(?!\s+%)"
)


def _wilson(events: int, total: int) -> tuple[float, float]:
    """95% Wilson score interval for one proportion."""
    p = events / total
    z2 = _Z_95**2
    centre = p + z2 / (2 * total)
    margin = _Z_95 * math.sqrt(p * (1 - p) / total + z2 / (4 * total**2))
    scale = 1 + z2 / total
    return max(0.0, (centre - margin) / scale), min(1.0, (centre + margin) / scale)


def newcombe_risk_difference(
    agent_events: int, agent_total: int, control_events: int, control_total: int
) -> tuple[float, float, float]:
    """Agent risk minus control risk, with its 95% interval.

    Newcombe's hybrid score interval for two independent proportions (Stat Med
    1998;17:873-90, method 10). It stays valid with zero events.
    """
    for events, total in ((agent_events, agent_total), (control_events, control_total)):
        if total < 1 or not 0 <= events <= total:
            raise ValueError(f"impossible arm counts: {events}/{total}")
    p1, p2 = agent_events / agent_total, control_events / control_total
    low1, high1 = _wilson(agent_events, agent_total)
    low2, high2 = _wilson(control_events, control_total)
    difference = p1 - p2
    return (
        difference,
        difference - math.hypot(p1 - low1, high2 - p2),
        difference + math.hypot(high1 - p1, p2 - low2),
    )


def counts_printed_in(text: str, counts: tuple[int, ...]) -> bool:
    """Whether every count appears in the text as a whole number."""
    printed = {int(match.replace(",", "")) for match in _COUNT_PATTERN.findall(text)}
    return printed.issuperset(counts)
