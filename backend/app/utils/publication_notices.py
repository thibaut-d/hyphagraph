"""Retraction published about a source.

PubMed links the notice to the original record (CommentsCorrections). It is stored in
source_metadata["publication_notice"] at import and by scripts/check_publication_notices.py,
and read through publication_notice() so that every page says the same thing. A retracted or
withdrawn study never votes (utils/study_design.py).

Expressions of concern are only listed by the script, for someone to read: PubMed keeps the
link after the journal rescinds one (PMID 32139370, about PMID 31666220).
"""
from __future__ import annotations

from xml.etree.ElementTree import Element

KEY = "publication_notice"
RETRACTED_TYPE = "Retracted Publication"
_RETRACTIONS = ("RetractionIn", "RetractedandRepublishedIn")


def _links(article: Element) -> list[Element]:
    return article.findall("./MedlineCitation/CommentsCorrectionsList/CommentsCorrections")


def concerns_from_xml(article: Element) -> list[str]:
    """PMIDs of the expressions of concern, still standing or not."""
    return [link.findtext("PMID") or "" for link in _links(article) if link.get("RefType") == "ExpressionOfConcernIn"]


def notice_from_xml(article: Element) -> dict[str, str] | None:
    """From an efetch PubmedArticle: the retraction and where it was published."""
    for link in _links(article):
        if link.get("RefType") in _RETRACTIONS:
            notice = {"status": "retracted"}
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
