"""
Review overlap: successive evidence syntheses on one question pool largely the same
trials (TODO-outcome-domains.md, DOM-6; choice of 2026-12-03, "most recent review").

When a claim has a systematic review or meta-analysis, only the most recent one votes
(the lead), with primary studies published after it (it cannot include them); older
syntheses, narrative reviews and withdrawn sources are set aside and reported as agreeing
or disagreeing with the lead. Used by the claim reading (claims.py) and the domain
reading (domains.py).

Contested (choice of 2026-12-03): when the lead contradicts at least CONTEST_MIN of the
sources set aside, their mean position gets a vote as heavy as the lead's, so the reading
falls back towards uncertain instead of flipping on one review (Cochrane 2018 on
duloxetine and milnacipran, against earlier positive reviews).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from uuid import UUID

from app.utils.study_design import finding_design, is_synthesis

Designs = dict[UUID, tuple[str | None, int | None]]  # source id -> (study design, year)
CONTEST_MIN = 2


def source_votes(evidence) -> dict[UUID, tuple[float, float, bool]]:
    """source id -> (weight, contribution, mixed): one vote per study."""
    by_source: dict[UUID, tuple[float, set[float]]] = {}
    for e in evidence:
        if not e.is_finding or e.weight <= 0:
            continue
        weight, signs = by_source.get(e.relation.source_id, (0.0, set()))
        by_source[e.relation.source_id] = (max(weight, e.weight), signs | {e.contribution})
    return {
        source_id: (weight, sum(signs) / len(signs), len(signs) > 1)
        for source_id, (weight, signs) in by_source.items()
    }


def study_votes(evidence) -> list[tuple[float, float, bool]]:
    """(weight, contribution, mixed) per source: one vote per study."""
    return list(source_votes(evidence).values())


@dataclass
class VoteSelection:
    counted: dict[UUID, tuple[float, float, bool]]
    lead: UUID | None = None          # the most recent synthesis, when there is one
    agreeing: list[UUID] = field(default_factory=list)     # set aside, same direction as the lead
    disagreeing: list[UUID] = field(default_factory=list)  # set aside, other direction
    contest_vote: tuple[float, float, bool] | None = None  # set when contested

    @property
    def contested(self) -> bool:
        return self.contest_vote is not None

    def votes(self) -> list[tuple[float, float, bool]]:
        """The counted votes, plus the contest vote when contested."""
        return [*self.counted.values(), *([self.contest_vote] if self.contest_vote else [])]


def _sign(value: float) -> int:
    return (value > 0) - (value < 0)


def claim_designs(evidence, designs: dict[UUID, tuple[str | None, int | None]]) -> dict[UUID, tuple[str | None, int | None]]:
    """The design each source has for this claim: its findings' own design when they all
    say the same (a review reporting a single trial is a trial here), else the source's."""
    by_source: dict[UUID, set] = {}
    for e in evidence:
        if e.is_finding:
            by_source.setdefault(e.relation.source_id, set()).add(finding_design(e.relation.evidence_context))
    result = {}
    for source_id, found in by_source.items():
        design, year = designs.get(source_id, (None, None))
        if design != "withdrawn" and len(found) == 1 and None not in found:
            design = "meta_analysis" if found == {"synthesis"} else "trial"
        result[source_id] = (design, year)
    return result


def select_votes(votes: dict[UUID, tuple[float, float, bool]], designs: dict[UUID, tuple[str | None, int | None]]) -> VoteSelection:
    """Without an evidence synthesis every study votes. With one, the most recent synthesis
    (then the heaviest) votes, with primary studies published after it (it cannot include
    them); older syntheses, narrative reviews and withdrawn sources are set aside."""
    syntheses = [s for s in votes if is_synthesis(designs.get(s, (None, None))[0])]
    if not syntheses:
        return VoteSelection(counted={s: v for s, v in votes.items() if designs.get(s, (None, None))[0] != "withdrawn"})
    lead = max(syntheses, key=lambda s: (designs[s][1] or 0, votes[s][0], str(s)))
    lead_year = designs[lead][1] or 0
    selection = VoteSelection(counted={lead: votes[lead]}, lead=lead)
    for source_id, vote in votes.items():
        if source_id == lead:
            continue
        design, year = designs.get(source_id, (None, None))
        if design == "withdrawn":
            continue
        if design != "review" and not is_synthesis(design) and year is not None and year > lead_year:
            selection.counted[source_id] = vote
        elif _sign(vote[1]) == _sign(votes[lead][1]):
            selection.agreeing.append(source_id)
        else:
            selection.disagreeing.append(source_id)
    if len(selection.disagreeing) >= CONTEST_MIN:
        others = [votes[s][1] for s in selection.disagreeing]
        selection.contest_vote = (votes[lead][0], sum(others) / len(others), False)
    return selection
