"""Locate verbatim assertions in the abstract section of known PubMed imports."""

import hashlib
import re
from dataclasses import dataclass
from uuid import UUID

from app.schemas.passage import AbstractMatch, TranscriptionRef

HEADER = "\n\n\nAbstract:\n"
TRANSCRIPT = "\n\nAttributed findings transcribed from https://"
WITH_TRANSCRIPT = "PubMed abstract and attributed findings.txt"
MAX_IMPORT_PREFIX = 128000


@dataclass(frozen=True)
class ImportedAbstract:
    pmid: str
    revision: UUID
    text: str
    sha256: str
    transcript: tuple[str, ...] = ()
    pmcid: str | None = None

    def transcription_ref(self, assertion: str, revision: UUID) -> TranscriptionRef | None:
        if self.transcript.count(assertion) != 1:
            return None
        return TranscriptionRef(
            pmid=self.pmid,
            pmcid=self.pmcid,
            source_revision_id=self.revision,
            relation_revision_id=revision,
            line=self.transcript.index(assertion) + 1,
        )

    def bounds(self, assertion: str) -> tuple[int, int] | None:
        return sentence_bounds(self.text, assertion)

    def locate(self, assertion: str, revision: UUID) -> AbstractMatch | None:
        bounds = self.bounds(assertion)
        if not bounds:
            return None
        start, end = bounds
        return AbstractMatch(
            pmid=self.pmid,
            source_revision_id=self.revision,
            relation_revision_id=revision,
            abstract_sha256=self.sha256,
            paragraph=self.text.count("\n\n", 0, start) + 1,
            start=start,
            end=end,
        )


def sentence_bounds(text: str, assertion: str) -> tuple[int, int] | None:
    # Exact Unicode, case and signs. Reject fragments that might omit a negation.
    start = text.find(assertion)
    if start < 0 or text.find(assertion, start + 1) != -1:
        return None
    end = start + len(assertion)
    before = text[:start].rstrip(" \t")
    after = text[end:]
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
    return start, end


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
    transcript: tuple[str, ...] = ()
    pmcid = None
    if len(prefix) > MAX_IMPORT_PREFIX:
        return None
    if filename == WITH_TRANSCRIPT:
        text, marker, appendix = text.partition(TRANSCRIPT)
        if not marker or TRANSCRIPT in appendix:
            return None
        target, _, lines = appendix.partition("\n")
        article = re.fullmatch(r"pmc\.ncbi\.nlm\.nih\.gov/articles/(PMC[1-9][0-9]{0,8})/", target)
        if article or target == f"pubmed.ncbi.nlm.nih.gov/{pmid}/":
            pmcid = article.group(1) if article else None
            transcript = tuple(lines.splitlines())
    elif filename != f"pubmed_{pmid}.txt":
        return None
    if not text or re.search(r"(?im)^(?:attributed |full text:|abstract:)", text):
        return None
    return ImportedAbstract(
        pmid, revision, text, hashlib.sha256(text.encode()).hexdigest(), transcript, pmcid
    )
