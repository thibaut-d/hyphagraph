from hashlib import sha256
from uuid import uuid4

from app.schemas.source import SourceWrite
from app.services.document_service import DocumentService
from app.services.preparation_text import StoredText, preparation_texts
from app.services.source_service import SourceService

QUOTE = "Participants reported a difference of −2 points after four weeks."


def locate(text: str):
    return StoredText(uuid4(), "pdf", text, sha256(text.encode()).hexdigest()).locate(QUOTE)


def test_only_line_wrapping_can_change():
    wrapped = QUOTE.replace("a difference", "a\n  difference")
    text = "Introduction. " + wrapped + " End."
    span = locate(text)
    assert span.excerpt == text[span.start : span.end] == wrapped
    assert not locate(text + " " + QUOTE)
    assert not locate("It is not the case that\n" + QUOTE)
    assert not locate(QUOTE.lower())
    assert not locate(QUOTE.replace("−", "-"))
    assert not locate(QUOTE + "5")


def test_no_truncated_sentence():
    text = QUOTE[:-1].rjust(DocumentService.MAX_TEXT_LENGTH)
    doc = StoredText(uuid4(), "txt", text, sha256(text.encode()).hexdigest())
    assert not doc.locate(QUOTE[:-1])


async def test_working_notes_and_unrecognized_transcripts_never_feed_preparation(db_session):
    sources = SourceService(db_session)
    ids = set()
    for kind, filename, content in (
        ("note", "study.txt", QUOTE),
        ("study", "working_notes.txt", QUOTE),
        ("article", "study.txt", "Notes de travail\n" + QUOTE),
        ("article", "pubmed_007.txt", QUOTE),
        (
            "article",
            "study.txt",
            "Attributed findings transcribed from https://example.org\n" + QUOTE,
        ),
    ):
        source = await sources.create(
            SourceWrite(kind=kind, title="Paper", url=f"https://example.org/{len(ids)}")
        )
        await sources.add_document_to_source(source.id, content, "txt", filename)
        ids.add(source.id)
    assert await preparation_texts(db_session, ids) == {}
