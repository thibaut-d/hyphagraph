"""
Inference math primitives.

Pure functions (no I/O). Contributions are in [-1, 1], confidence and disagreement in
[0, 1]. The aggregation model is documented in docs/architecture/COMPUTED_RELATIONS.md
and applied per claim in inference/claims.py.
"""
import logging
import math
from collections.abc import Iterable

logger = logging.getLogger(__name__)

CANONICAL_DIRECTIONS = {"supports", "contradicts", "neutral"}


def normalize_direction(direction: str | None) -> str:
    """
    Normalise legacy direction values to canonical form.

    "positive" / "supports"   → "supports"
    "negative" / "contradicts" → "contradicts"
    "neutral" / None / ""     → "neutral"
    Any other value           → "neutral" (logged as warning)
    """
    if direction in {"positive", "supports"}:
        return "supports"
    if direction in {"negative", "contradicts"}:
        return "contradicts"
    if not direction or direction == "neutral":
        return "neutral"
    logger.warning("normalize_direction: unrecognised value %r — treating as neutral", direction)
    return "neutral"


def compute_confidence(coverage: float, lambda_param: float = 1.0) -> float:
    """
    Convert evidence coverage into a [0, 1] confidence value.

    Exponential saturation: confidence = 1 - e^(-λ × coverage). More weighted evidence
    gives more confidence; λ controls the growth rate. 0 for zero or negative coverage.
    """
    if coverage <= 0:
        return 0.0
    return 1 - math.exp(-lambda_param * coverage)


def compute_disagreement(weighted_contributions: Iterable[tuple[float, float]]) -> float:
    """
    How much the evidence cancels out, from (weight, contribution) pairs.

    0.0 = every non-null contribution points the same way; 1.0 = they cancel exactly.
    Computed as 1 - |Σ w·c| / Σ w·|c|. Null contributions (c = 0) carry no direction.
    """
    signed_sum = 0.0
    absolute_sum = 0.0
    for weight, contribution in weighted_contributions:
        signed_sum += weight * contribution
        absolute_sum += weight * abs(contribution)
    if absolute_sum == 0:
        return 0.0
    return 1 - (abs(signed_sum) / absolute_sum)
