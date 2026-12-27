"""Locate verbatim assertions in the abstract section of known PubMed imports."""

import hashlib
import re
from dataclasses import dataclass
from uuid import UUID

from app.schemas.passage import AbstractMatch

HEADER = "\n\n\nAbstract:\n"
TRANSCRIPT = "\n\nAttributed findings transcribed from https://"
WITH_TRANSCRIPT = "PubMed abstract and attributed findings.txt"
MAX_IMPORT_PREFIX = 16000


@dataclass(frozen=True)
class ImportedAbstract:
    pmid: str
    revision: UUID
    text: str
    sha256: str

    def locate(self, assertion: str, revision: UUID) -> AbstractMatch | None:
        # Exact Unicode, case and signs. Reject fragments that might omit a negation.
        start = self.text.find(assertion)
        if start < 0 or self.text.find(assertion, start + 1) != -1:
            return None
        end = start + len(assertion)
        before = self.text[:start].rstrip(" \t")
        after = self.text[end:]
        if before and before[-1] not in "\n.!?:":
            return None
        if (
            after
            and after[0] != "\n"
            and not (
                (assertion.endswith((".", "!", "?")) and after[0].isspace())
                or re.match(r"[.!?](?:\s|$)", after)
            )
        ):
            return None
        return AbstractMatch(
            pmid=self.pmid,
            source_revision_id=self.revision,
            relation_revision_id=revision,
            abstract_sha256=self.sha256,
            paragraph=self.text.count("\n\n", 0, start) + 1,
            start=start,
            end=end,
        )


def candidate_text(evidence: dict | None) -> str | None:
    raw = (evidence or {}).get("assertion_text")
    if not isinstance(raw, str):
        return None
    text = raw.strip()
    if not 55 <= len(text) <= 1200 or "\n" in text or len(re.findall(r"[^\W\d_]{2,}", text)) < 6:
        return None
    return text


def imported_abstract(
    *,
    revision: UUID,
    url: str,
    metadata: dict | None,
    title: str,
    filename: str | None,
    prefix: str | None,
) -> ImportedAbstract | None:
    """Never use the title, publisher notes, transcribed tables or arbitrary uploaded files."""
    if not isinstance(metadata, dict) or not prefix or not title:
        return None
    pmid = str(metadata.get("pmid", ""))
    if (
        metadata.get("source") != "pubmed"
        or metadata.get("import_method") != "pubmed_api"
        or metadata.get("imported_via") not in ("bulk_import", "autonomous_ingestion")
        or not re.fullmatch(r"[1-9][0-9]{0,8}", pmid)
        or url != f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
        or not prefix.startswith(title + HEADER)
    ):
        return None

    text = prefix[len(title + HEADER) :]
    if filename == WITH_TRANSCRIPT:
        text, marker, _ = text.partition(TRANSCRIPT)
        if not marker:
            return None
    elif filename != f"pubmed_{pmid}.txt" or len(prefix) > MAX_IMPORT_PREFIX:
        return None
    if not text or re.search(r"(?im)^(?:attributed |full text:|abstract:)", text):
        return None
    return ImportedAbstract(pmid, revision, text, hashlib.sha256(text.encode()).hexdigest())
