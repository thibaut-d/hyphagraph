"""
Outcome normalisation: "pain-intensity", "moderate-pain-relief", "average-pain-intensity"
measure the concept "pain". Evidence about an outcome adds up at the concept level; the
measured aspect (intensity, moderate relief) is kept as a qualifier (scope.outcome_measure).

Only measurement wording is stripped, and callers only map to a base concept that already
exists, so "self-efficacy" or "treatment-outcomes" never become "efficacy" / "treatment".
"""
import re

# Leading words that qualify how much / how the outcome was measured.
_MEASURE_PREFIXES = {
    "moderate", "substantial", "significant", "meaningful", "clinically", "overall", "total",
    "mean", "average", "perceived", "daily", "improved", "reduced", "increased", "decreased",
    "greater", "better", "worse", "half", "fifty", "thirty", "percent",
}
# Trailing words that name the measured aspect of the outcome. ("outcome" is not one:
# "radiofrequency-denervation-outcome" is the result of a treatment, not the treatment.)
_MEASURE_SUFFIXES = {
    "intensity", "severity", "score", "scores", "scale", "level", "levels", "relief", "reduction",
    "reductions", "improvement", "improvements", "change", "changes", "rating", "ratings",
    "frequency",
}
_NUMBER = re.compile(r"^\d+(?:percent|pct)?$")
# Too generic to be the concept an outcome measures.
_GENERIC_BASES = {
    "treatment", "therapy", "therapeutic", "clinical", "surgical", "patient", "patients", "health",
    "global", "efficacy", "effect", "effects", "response", "symptom", "symptoms", "impression",
}


def outcome_base_candidates(slug: str) -> list[str]:
    """Shorter concept slugs an outcome slug may measure, most specific first.

    "average-pain-intensity" -> ["pain-intensity", "pain"]; [] when nothing to strip.
    """
    tokens = [t for t in slug.split("-") if t]
    candidates: list[str] = []
    start, end = 0, len(tokens)
    while True:
        changed = False
        if end - start > 1 and (tokens[start] in _MEASURE_PREFIXES or _NUMBER.match(tokens[start])):
            start += 1
            changed = True
        elif end - start > 1 and tokens[end - 1] in _MEASURE_SUFFIXES:
            end -= 1
            changed = True
        if not changed:
            break
        candidate = "-".join(tokens[start:end])
        generic = all(token in _GENERIC_BASES for token in tokens[start:end])  # "patient-global"
        if candidate and candidate != slug and candidate not in candidates and not generic:
            candidates.append(candidate)
    return candidates
