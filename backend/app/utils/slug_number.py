"""
Singular/plural variants of a slug ("adverse-events" <-> "adverse-event"), so that one
concept is not split across two entities by grammatical number. Only the last word varies.
"""

_INVARIANT_ENDINGS = ("ss", "us", "is", "ics")
_INVARIANT_WORDS = {
    "diabetes", "herpes", "rabies", "scabies", "measles", "mumps", "rickets", "series",
    "species", "news", "lupus", "aids", "gas", "plus", "bias", "status", "fibrosis",
}


def number_variants(slug: str) -> list[str]:
    head, _, last = slug.rpartition("-")
    prefix = f"{head}-" if head else ""
    if len(last) < 4 or last in _INVARIANT_WORDS or last.endswith(_INVARIANT_ENDINGS):
        return []
    if last.endswith("ies"):
        return [f"{prefix}{last[:-3]}y"]
    if last.endswith("s"):
        return [f"{prefix}{last[:-1]}"]
    if last.endswith("y") and last[-2] not in "aeiou":
        return [f"{prefix}{last[:-1]}ies"]
    return [f"{prefix}{last}s"]
