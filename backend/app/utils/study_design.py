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
    if "Meta-Analysis" in found:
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
