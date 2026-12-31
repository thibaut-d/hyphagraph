"""Private preparation reads stored publication text, never summaries or relation notes."""

import json
import re
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from typing import Literal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.source_revision import SourceRevision
from app.schemas.physician_preparation import DocumentSpan
from app.services.abstract_location import (
    MAX_IMPORT_PREFIX,
    WITH_TRANSCRIPT,
    ImportedAbstract,
    candidate_text,
    imported_abstract,
    sentence_bounds,
)
from app.services.document_service import DocumentService

HAS_INDEX = json.loads(
    (Path(__file__).resolve().parents[2] / "data" / "has_passages.json").read_text(encoding="utf-8")
)
HAS_FILES = {f"{entry['key']}-passages.txt" for entry in HAS_INDEX.values()}

DOCUMENT_KINDS = {
    "article",
    "study",
    "review",
    "guideline",
    "report",
    "book",
    "case_report",
    "website",
}


@dataclass(frozen=True)
class StoredText:
    revision: UUID
    kind: Literal["pdf", "txt", "web"]
    text: str
    sha256: str

    def locate(self, assertion: str) -> DocumentSpan | None:
        # Ignore line wrapping, never wording, numbers, case or signs. Offsets
        # refer to the unmodified stored text, not the normalized comparison.
        phrase = candidate_text({"assertion_text": " ".join(assertion.split())})
        if not phrase or not sentence_bounds(" ".join(self.text.split()), phrase):
            return None
        match = re.search(r"\s+".join(map(re.escape, phrase.split(" "))), self.text)
        if not match:
            return None
        # A clipped last sentence could omit an important qualifier.
        if (
            len(self.text) >= DocumentService.MAX_TEXT_LENGTH
            and not self.text[match.end() :].strip()
            and not phrase.endswith((".", "!", "?"))
        ):
            return None
        return DocumentSpan(
            kind=self.kind,
            sha256=self.sha256,
            start=match.start(),
            end=match.end(),
            excerpt=match.group(),
        )


PreparationText = ImportedAbstract | StoredText


def exact_finding(document: PreparationText, span: str) -> str | None:
    text = span.strip()
    if not text or len(text) > 500:
        return None
    if isinstance(document, ImportedAbstract):
        return text if candidate_text({"assertion_text": text}) and document.bounds(text) else None
    return text if document.locate(text) else None


async def preparation_texts(db: AsyncSession, ids: set[UUID]) -> dict[UUID, PreparationText]:
    if not ids:
        return {}
    sr = SourceRevision
    rows = await db.execute(
        select(
            sr.source_id,
            sr.id,
            sr.kind,
            sr.title,
            sr.url,
            sr.document_format,
            sr.document_file_name,
            sr.source_metadata,
            sr.document_extracted_at,
            func.substr(sr.document_text, 1, MAX_IMPORT_PREFIX + 1).label("body"),
        ).where(
            sr.source_id.in_(ids),
            sr.is_current.is_(True),
            sr.status == "confirmed",
            sr.document_format.in_(["pdf", "txt"]),
        )
    )
    result: dict[UUID, PreparationText] = {}
    for row in rows:
        name, text = row.document_file_name, row.body
        # Indexed guidance is background. Never re-extract it as study findings.
        if row.url in HAS_INDEX or name in HAS_FILES:
            continue
        if not name or not text or not text.strip() or len(text) > MAX_IMPORT_PREFIX:
            continue
        # A failed PubMed check must never turn an appended transcription into a document.
        if row.document_format == "txt" and (
            name == WITH_TRANSCRIPT
            or name.lower().startswith("pubmed")
            or row.url.startswith("https://pubmed.ncbi.nlm.nih.gov/")
            or (
                isinstance(row.source_metadata, dict)
                and row.source_metadata.get("import_method") == "pubmed_api"
            )
        ):
            abstract = imported_abstract(
                revision=row.id,
                title=row.title,
                url=row.url,
                metadata=row.source_metadata,
                filename=name,
                prefix=text,
            )
            if abstract:
                result[row.source_id] = abstract
            continue
        if (
            not row.document_extracted_at
            or row.kind not in DOCUMENT_KINDS
            or not name.lower().endswith("." + row.document_format)
            or re.match(r"(?i)^(?:working[-_ ]*)?notes(?:[._ -]|$)", name)
            or re.search(
                r"(?im)^\s*(?:attributed findings transcribed|working notes|notes de travail)", text
            )
        ):
            continue
        result[row.source_id] = StoredText(
            row.id,
            "web" if name == "web_content.txt" else row.document_format,
            text,
            sha256(text.encode()).hexdigest(),
        )
    return result
