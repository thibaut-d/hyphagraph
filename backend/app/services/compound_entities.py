"""
Compound entities: slugs made of modifiers around the slug of another entity
("chronic-low-back-pain" = chronic + low-back-pain).

A compound is either
- a qualified mention of its head: the modifier belongs on the relation as a typed
  qualifier ("postoperative-opioid-consumption" -> opioid-consumption, timeframe
  postoperative), so the entity should be split;
- an established subtype of its head ("chronic-low-back-pain", "type-2-diabetes"):
  kept, and linked to the head by an is-a link;
- a different concept that merely contains the head's words
  ("oswestry-disability-index" is an instrument, not a kind of disability).

This module only finds candidates; the decision is made elsewhere (see
scripts/consolidate_compounds.py and TODO-graph-consolidation.md).
"""
from dataclasses import dataclass

# Words that join two concepts rather than qualify one ("children-and-adolescents",
# "quality-of-life"): a compound whose modifiers contain them is not a qualified head.
_JOINING_WORDS = frozenset({"and", "or", "with", "without", "of", "in", "for", "to", "the", "vs", "versus", "plus"})
_MIN_HEAD_LENGTH = 4

# Qualifier types a split compound may write on its relations' scope. Keys already
# used in relation scopes are reused rather than invented.
QUALIFIER_KEYS = {
    "timeframe": "when the outcome or condition is considered (postoperative, preoperative, 6-month, nocturnal)",
    "population": "who (age range, sex, healthy, athletes, older)",
    "severity": "how severe or intense (mild, moderate, severe, serious, poor)",
    "setting": "where or how delivered (aquatic, home-based, group, online, supervised)",
    "route": "route of administration (oral, topical, intravenous, epidural)",
    "dosage": "dose or intensity of an intervention (low-dose, high-intensity)",
    "frequency": "how often (daily, weekly, monthly)",
    "outcome_measure": "which aspect of the concept is measured (intensity, frequency, score, use, consumption)",
    "location": "body site of a symptom or intervention when it does not define a distinct disease",
}


@dataclass(frozen=True)
class CompoundCandidate:
    slug: str
    head: str
    prefix: str  # modifier words before the head, hyphen-joined ("" when none)
    suffix: str  # modifier words after the head

    @property
    def modifiers(self) -> str:
        return " ".join(part.replace("-", " ") for part in (self.prefix, self.suffix) if part)


def find_compound_candidates(slugs: set[str]) -> list[CompoundCandidate]:
    """For every slug, the longest other slug it contains as a contiguous run of words
    (the rightmost one on a tie).

    Candidates whose leftover words include a joining word are dropped: they join
    concepts ("children-and-adolescents") rather than qualify one.
    """
    candidates: list[CompoundCandidate] = []
    for slug in sorted(slugs):
        tokens = slug.split("-")
        best: tuple[int, int] | None = None
        for start in range(len(tokens)):
            for end in range(len(tokens), start, -1):
                if (start, end) == (0, len(tokens)):
                    continue
                head = "-".join(tokens[start:end])
                if len(head) < _MIN_HEAD_LENGTH or head not in slugs:
                    continue
                # Longest head; on a tie the rightmost one, since English compounds put
                # the head last ("cancer-pain" is a kind of pain, not of cancer).
                if best is None or (end - start, start) > (best[1] - best[0], best[0]):
                    best = (start, end)
        if best is None:
            continue
        start, end = best
        leftover = tokens[:start] + tokens[end:]
        if any(word in _JOINING_WORDS for word in leftover):
            continue
        candidates.append(
            CompoundCandidate(
                slug=slug,
                head="-".join(tokens[start:end]),
                prefix="-".join(tokens[:start]),
                suffix="-".join(tokens[end:]),
            )
        )
    return candidates
