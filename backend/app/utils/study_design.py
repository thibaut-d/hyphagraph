"""Study design of a source, from its PubMed publication types (TODO-outcome-domains.md,
review overlap).

Stored in SourceRevision.source_metadata["study_design"]:
- "systematic_review" / "meta_analysis": evidence syntheses; successive syntheses on one
  question largely pool the same trials, so the domain reading counts only the most
  recent one (inference/domains.py);
- "review": narrative review;
- "trial": randomized or controlled clinical trial;
- "withdrawn": withdrawn or retracted (never votes);
- "other": anything else PubMed describes (observational study, case report...).

A finding can be more precise than its source: a systematic review may report one trial
("in a 15-week trial of 107 young participants..."). The extraction records that design
in the relation's evidence_context.study_design; finding_design() reads it.
"""
from __future__ import annotations

import math

SYNTHESES = frozenset({"systematic_review", "meta_analysis"})

_TRIALS = {
    "Randomized Controlled Trial", "Controlled Clinical Trial", "Clinical Trial",
    "Clinical Trial, Phase I", "Clinical Trial, Phase II", "Clinical Trial, Phase III",
    "Clinical Trial, Phase IV", "Pragmatic Clinical Trial", "Equivalence Trial",
}


PRIMARY = frozenset({
    "randomized_controlled_trial", "nonrandomized_trial", "cohort_study", "case_control_study",
    "cross_sectional_study", "case_series", "case_report",
})


def design_from_publication_types(types: list[str] | None, title: str | None = None) -> str | None:
    """None when PubMed gave no publication type (unknown, not "other")."""
    if (title or "").strip().upper().startswith("WITHDRAWN") or "Retracted Publication" in (types or []):
        return "withdrawn"
    if not types:
        return None
    found = set(types)
    if found & {"Meta-Analysis", "Network Meta-Analysis"}:
        return "meta_analysis"
    if "Systematic Review" in found:
        return "systematic_review"
    if "Review" in found:
        return "review"
    if found & _TRIALS:
        return "trial"
    return "other"


def is_synthesis(design: str | None) -> bool:
    return design in SYNTHESES


def finding_design(evidence_context: dict | None) -> str | None:
    """"synthesis" or "primary" from the finding's own study design, else None."""
    design = (evidence_context or {}).get("study_design")
    if design in SYNTHESES:
        return "synthesis"
    if design in PRIMARY:
        return "primary"
    return None


# --- Weight of a review in the pooled review vote (review_overlap.py; choice of 2026-12-04:
# weigh every review instead of choosing one). The criteria are read from the abstract
# (scripts/extract_review_quality.py, source_metadata["review_quality"]): what a review
# *reports* doing, not an appraisal of how well it did it.
NARRATIVE_WEIGHT = 0.25


def review_weight(design: str | None, quality: dict | None = None) -> float:
    """Relative weight of a review among the reviews of one claim.

    - withdrawn: 0; narrative review (or a "systematic" review reporting no systematic
      search): 0.25;
    - systematic review / meta-analysis: method x size, where
      method = 1 + 0.5 risk of bias assessed + 0.5 certainty rated (GRADE) + 0.25 pooled
      (meta-analysis), from 1 to 2.25;
      size = 0.5 + log10(1 + included studies) / 2, bounded to [0.5, 1.5] (1 study: 0.65,
      10: 1.02, 30: 1.25, 100+: 1.5), 1 when the abstract does not say.
    """
    quality = quality or {}
    if design == "withdrawn":
        return 0.0
    if design not in SYNTHESES or quality.get("systematic_search") is False:
        return NARRATIVE_WEIGHT
    pooled = quality.get("meta_analysis")
    if pooled is None:
        pooled = design == "meta_analysis"
    method = 1 + 0.5 * bool(quality.get("risk_of_bias")) + 0.5 * bool(quality.get("grade")) + 0.25 * bool(pooled)
    studies = quality.get("n_studies")
    if isinstance(studies, int) and studies > 0:
        size = min(1.5, max(0.5, 0.5 + math.log10(1 + studies) / 2))
    else:
        size = 1.0
    return round(method * size, 4)
