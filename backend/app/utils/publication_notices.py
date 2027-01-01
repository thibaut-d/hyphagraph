"""Retraction or expression of concern published about a source.

PubMed links both to the original record (CommentsCorrections). They are stored in
source_metadata["publication_notice"] at import and by scripts/check_publication_notices.py,
and read through publication_notice() so that every page says the same thing. A retracted or
withdrawn study never votes (utils/study_design.py); an expression of concern is shown but
leaves the vote unchanged, as the journal has not decided.
"""
from __future__ import annotations

from xml.etree.ElementTree import Element

KEY = "publication_notice"
RETRACTED_TYPE = "Retracted Publication"
# Most serious first.
_REF_TYPES = {
    "RetractionIn": "retracted",
    "RetractedandRepublishedIn": "retracted",
    "ExpressionOfConcernIn": "concern",
}


def notice_from_xml(article: Element) -> dict[str, str] | None:
    """From an efetch PubmedArticle: the most serious notice and where it was published."""
    links = article.findall("./MedlineCitation/CommentsCorrectionsList/CommentsCorrections")
    for ref_type, status in _REF_TYPES.items():
        for link in links:
            if link.get("RefType") == ref_type:
                notice = {"status": status}
                if pmid := link.findtext("PMID"):
                    notice["pmid"] = pmid
                if reference := link.findtext("RefSource"):
                    notice["reference"] = reference
                return notice
    types = {e.text for e in article.findall("./MedlineCitation/Article/PublicationTypeList/PublicationType")}
    return {"status": "retracted"} if RETRACTED_TYPE in types else None


def publication_notice(metadata: dict | None) -> dict[str, str] | None:
    """The notice to show for a source. Sources excluded as "withdrawn" before the notice was
    recorded are still announced, without the link."""
    metadata = metadata or {}
    stored = metadata.get(KEY)
    if stored:
        return stored
    if RETRACTED_TYPE in (metadata.get("publication_types") or []):
        return {"status": "retracted"}
    if metadata.get("study_design") == "withdrawn":
        return {"status": "withdrawn"}
    return None
