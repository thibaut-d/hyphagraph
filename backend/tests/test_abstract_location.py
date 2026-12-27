from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.schemas.relation import RelationRead, RoleRevisionRead
from app.services.abstract_location import (
    HEADER,
    TRANSCRIPT,
    WITH_TRANSCRIPT,
    candidate_text,
    imported_abstract,
)
from app.services.publication_passages import attach_passages

QUOTE = "The difference between the two groups was −1.23 points at four weeks."
BODY = "BACKGROUND: A study.\n\nRESULTS: " + QUOTE
META = {
    "source": "pubmed",
    "pmid": "123",
    "imported_via": "bulk_import",
    "import_method": "pubmed_api",
}
URL = "https://pubmed.ncbi.nlm.nih.gov/123/"


def abstract(**changes):
    args = dict(
        revision=uuid4(),
        url=URL,
        title="Paper",
        metadata=META,
        filename="pubmed_123.txt",
        prefix="Paper" + HEADER + BODY,
    )
    return imported_abstract(**(args | changes))


def test_unique_verbatim_unicode_location():
    doc = abstract()
    match = doc.locate(QUOTE, uuid4())
    assert BODY[match.start : match.end] == QUOTE
    assert match.paragraph == 2 and match.source_revision_id == doc.revision
    assert doc.locate(QUOTE.replace("−", "-"), uuid4()) is None
    assert doc.locate(QUOTE.lower(), uuid4()) is None
    assert candidate_text({"statistical_support": QUOTE}) is None
    for value in (None, {}, "p < 0.05", "1.42 " * 22, QUOTE + "\n" + QUOTE):
        assert candidate_text({"assertion_text": value}) is None


@pytest.mark.parametrize(
    "changes",
    [
        {"url": URL + "extra"},
        {"title": "Foreign"},
        {"filename": "pubmed_999.txt"},
        {"filename": "upload.txt"},
        {"filename": WITH_TRANSCRIPT},
        {"metadata": {}},
        {"metadata": META | {"source": "uploaded"}},
        {"metadata": META | {"pmid": "456"}},
        {"metadata": META | {"imported_via": "form"}},
        {"prefix": "Paper" + HEADER + BODY + "\n\nFull Text:\nAppendix"},
        {"prefix": "Paper" + HEADER + BODY + "\n\nAttributed findings added"},
    ],
)
def test_rejects_unknown_edition_or_boundaries(changes):
    assert abstract(**changes) is None


def test_transcripts_are_not_part_of_the_abstract():
    doc = abstract(
        filename=WITH_TRANSCRIPT,
        prefix="Paper" + HEADER + BODY + TRANSCRIPT + "example.org\n" + QUOTE,
    )
    assert doc.text == BODY and doc.locate(QUOTE, uuid4())
    assert doc.sha256 == abstract().sha256
    for body in (
        "Different text.",
        BODY + " " + QUOTE,
        "Not " + QUOTE,
        QUOTE[:-1] + " only in controls.",
    ):
        assert not abstract(prefix="Paper" + HEADER + body).locate(QUOTE[:-1], uuid4())


def test_transcription_is_a_separate_unverified_pointer():
    def imported(target, lines=QUOTE):
        return abstract(
            filename=WITH_TRANSCRIPT,
            prefix="Paper" + HEADER + "Abstract only." + TRANSCRIPT + target + "\n" + lines,
        )

    target = "pmc.ncbi.nlm.nih.gov/articles/PMC12345/"
    doc = imported(target)
    assert not doc.locate(QUOTE, uuid4())
    ref = doc.transcription_ref(QUOTE, uuid4())
    assert ref.pmcid == "PMC12345" and ref.line == 1
    assert imported("pubmed.ncbi.nlm.nih.gov/123/").transcription_ref(QUOTE, uuid4()).pmcid is None
    for other in ("example.org", target + "?foo", "pubmed.ncbi.nlm.nih.gov/999/"):
        assert not imported(other).transcription_ref(QUOTE, uuid4())
    assert not imported(target, QUOTE + "\n" + QUOTE).transcription_ref(QUOTE, uuid4())
    assert not imported(target, "Not " + QUOTE).transcription_ref(QUOTE, uuid4())


@pytest.mark.asyncio
async def test_live_binding_is_read_only_and_invalidates_on_change(db_session):
    source = Source(id=uuid4())
    db_session.add(source)
    await db_session.flush()
    revision = SourceRevision(
        source_id=source.id,
        kind="study",
        title="Paper",
        source_metadata=META,
        url=URL,
        document_format="txt",
        document_file_name="pubmed_123.txt",
        document_text="Paper" + HEADER + BODY,
    )
    db_session.add(revision)
    await db_session.flush()
    now = datetime.now(timezone.utc)
    role = RoleRevisionRead(
        id=uuid4(), entity_id=uuid4(), relation_revision_id=uuid4(), role_type="target"
    )
    row = RelationRead(
        id=uuid4(),
        source_id=source.id,
        created_at=now,
        updated_at=now,
        roles=[role],
        evidence_context={"assertion_text": QUOTE},
    )
    await attach_passages(db_session, [row])
    assert row.passage is None
    assert row.abstract_match.source_revision_id == revision.id
    assert row.abstract_match.relation_revision_id == role.relation_revision_id
    assert "BACKGROUND" not in row.model_dump_json()
    row.roles = [role, role.model_copy(update={"relation_revision_id": uuid4()})]
    await attach_passages(db_session, [row])
    assert row.abstract_match is None
    row.roles = [role]
    revision.document_text = "Paper" + HEADER + "New edition."
    await db_session.flush()
    await attach_passages(db_session, [row])
    assert not row.abstract_match and not row.passage
