"""Date an article entered PubMed, stored in source_metadata["pubmed_date"] (YYYY-MM-DD).

A source only records its publication year, and the journal issue date is often a month, a
season or a future issue. The day the record entered PubMed is exact and comes from one
place, so the watch (services/watch_service.py) orders recent publications by it.
"""
from __future__ import annotations

from datetime import date
from xml.etree.ElementTree import Element

KEY = "pubmed_date"
# "entrez" is the day PubMed created the record; "pubmed" is kept for records without it.
_STATUSES = ("entrez", "pubmed")


def _iso(year: object, month: object, day: object) -> str | None:
    try:
        return date(int(str(year)), int(str(month)), int(str(day))).isoformat()
    except ValueError:
        return None


def pubmed_date_from_xml(article: Element) -> str | None:
    """From an efetch PubmedArticle. Only its own history: references carry other dates."""
    found: dict[str | None, str | None] = {}
    for entry in article.findall("./PubmedData/History/PubMedPubDate"):
        found[entry.get("PubStatus")] = _iso(
            entry.findtext("Year"), entry.findtext("Month"), entry.findtext("Day")
        )
    return next((found[status] for status in _STATUSES if found.get(status)), None)


def pubmed_date_from_summary(summary: dict) -> str | None:
    """From an esummary record, whose history dates read "2026/11/03 06:22"."""
    found: dict[str | None, str | None] = {}
    for entry in summary.get("history") or []:
        parts = str(entry.get("date") or "").split(" ")[0].split("/")
        found[entry.get("pubstatus")] = _iso(*parts) if len(parts) == 3 else None
    return next((found[status] for status in _STATUSES if found.get(status)), None)
