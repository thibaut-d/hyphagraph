"""
Review overlap: successive evidence syntheses on one question pool largely the same
trials (TODO-outcome-domains.md, DOM-6).

Choice of 2026-12-04 (replaces "only the most recent review votes" of 2026-12-03): no
review is chosen. When a claim has a systematic review or meta-analysis, all its reviews
are pooled into ONE vote, as heavy as one source, whose position is the mean of their
positions weighted by what each review reports about its method and size
(app/utils/study_design.py review_weight). Pooling keeps the same trials from being
counted once per review; weighing keeps a single review from deciding alone.

Primary studies published after the most recent systematic review / meta-analysis vote
on their own (no review can include them); earlier ones are set aside (assumed covered by
the reviews) and reported as agreeing or disagreeing with the pooled position. Withdrawn
sources never count.

Divergent ("contested"): at least two reviews and, among them, both the weight in favour
and the weight against reach DIVERGENCE_SHARE of the reviews' total weight. The pooled
vote then counts as mixed. Used by the claim reading (claims.py) and the domain reading
(domains.py).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from uuid import UUID

from app.utils.study_design import finding_design, is_synthesis, review_weight

# source id -> (study design, year[, review quality]); see claims.load_source_designs
Designs = dict[UUID, tuple]
Vote = tuple[float, float, bool]  # (weight, contribution, mixed)
DIVERGENCE_SHARE = 0.25


def design_of(designs: Designs, source_id) -> str | None:
    return (designs.get(source_id) or (None, None))[0]


def year_of(designs: Designs, source_id) -> int | None:
    return (designs.get(source_id) or (None, None))[1]


def quality_of(designs: Designs, source_id) -> dict | None:
    value = designs.get(source_id) or ()
    return value[2] if len(value) > 2 else None


def source_votes(evidence) -> dict[UUID, Vote]:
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


def study_votes(evidence) -> list[Vote]:
    """(weight, contribution, mixed) per source: one vote per study."""
    return list(source_votes(evidence).values())


@dataclass
class VoteSelection:
    counted: dict[UUID, Vote]                                  # studies voting on their own
    reviews: dict[UUID, float] = field(default_factory=dict)   # pooled reviews -> relative weight
    pool_vote: Vote | None = None                              # the reviews' one vote
    lead: UUID | None = None                                   # the heaviest review
    reviews_agreeing: list[UUID] = field(default_factory=list)     # same direction as the pool
    reviews_disagreeing: list[UUID] = field(default_factory=list)
    agreeing: list[UUID] = field(default_factory=list)     # earlier primary studies set aside
    disagreeing: list[UUID] = field(default_factory=list)
    divergent: bool = False

    @property
    def contested(self) -> bool:
        return self.divergent

    def votes(self) -> list[Vote]:
        """The votes that make the score: studies on their own, plus the pooled reviews."""
        return [*self.counted.values(), *([self.pool_vote] if self.pool_vote else [])]

    def review_shares(self) -> dict[UUID, float]:
        """Weight each pooled review carries in the score (the pool vote shared by weight)."""
        total = sum(self.reviews.values())
        if not self.pool_vote or total <= 0:
            return {}
        return {s: self.pool_vote[0] * w / total for s, w in self.reviews.items()}


def _sign(value: float) -> int:
    return (value > 0) - (value < 0)


def claim_designs(evidence, designs: Designs) -> Designs:
    """The design each source has for this claim: its findings' own design when they all
    say the same (a review reporting a single trial is a trial here), else the source's."""
    by_source: dict[UUID, set] = {}
    for e in evidence:
        if e.is_finding:
            by_source.setdefault(e.relation.source_id, set()).add(finding_design(e.relation.evidence_context))
    result = {}
    for source_id, found in by_source.items():
        value = tuple(designs.get(source_id) or (None, None))
        design = value[0]
        if design != "withdrawn" and len(found) == 1 and None not in found:
            design = "meta_analysis" if found == {"synthesis"} else "trial"
        result[source_id] = (design, *value[1:])
    return result


def select_votes(votes: dict[UUID, Vote], designs: Designs) -> VoteSelection:
    """Without a systematic review / meta-analysis every (non-withdrawn) study votes. With
    one, all reviews (narrative ones lightly) are pooled into one vote; primary studies
    after the most recent systematic review vote on their own, earlier ones are set aside."""
    live = {s: v for s, v in votes.items() if design_of(designs, s) != "withdrawn"}
    syntheses = [s for s in live if is_synthesis(design_of(designs, s))]
    if not syntheses:
        return VoteSelection(counted=live)
    latest = max(year_of(designs, s) or 0 for s in syntheses)
    selection = VoteSelection(counted={})
    for source_id, vote in live.items():
        design, year = design_of(designs, source_id), year_of(designs, source_id)
        if is_synthesis(design) or design == "review":
            weight = review_weight(design, quality_of(designs, source_id))
            if weight > 0:
                selection.reviews[source_id] = weight
        elif year is not None and year > latest:
            selection.counted[source_id] = vote
        else:
            selection.agreeing.append(source_id)  # sorted by direction once the pool is known

    total = sum(selection.reviews.values())
    position = sum(live[s][1] * w for s, w in selection.reviews.items()) / total
    in_favour = sum(w for s, w in selection.reviews.items() if live[s][1] > 0)
    against = sum(w for s, w in selection.reviews.items() if live[s][1] < 0)
    selection.divergent = len(selection.reviews) >= 2 and min(in_favour, against) >= DIVERGENCE_SHARE * total
    selection.pool_vote = (max(live[s][0] for s in selection.reviews), position, selection.divergent)
    selection.lead = max(selection.reviews, key=lambda s: (selection.reviews[s], year_of(designs, s) or 0, str(s)))

    pool_sign = _sign(position)
    for s in selection.reviews:
        (selection.reviews_agreeing if _sign(live[s][1]) == pool_sign else selection.reviews_disagreeing).append(s)
    earlier, selection.agreeing = selection.agreeing, []
    for s in earlier:
        (selection.agreeing if _sign(live[s][1]) == pool_sign else selection.disagreeing).append(s)
    return selection
