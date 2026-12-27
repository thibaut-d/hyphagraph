import json
from hashlib import sha256
from uuid import uuid4

import pytest

from app.schemas.physician_preparation import PrepareQuestion
from app.schemas.relation import RelationRead
from app.schemas.source import SourceWrite
from app.services.document_service import DocumentService
from app.services.physician_preparation import Anchor, _checked
from app.services.preparation_text import StoredText, preparation_texts
from app.services.source_service import SourceService

QUOTE = "Participants reported a difference of −2 points after four weeks."


def test_quote_must_distinguish_outcomes_even_when_the_abstract_is_shared():
    source, edition = uuid4(), uuid4()
    data = PrepareQuestion(question="What changed?", language="en")

    def passage(text):
        row = RelationRead.model_construct(id=uuid4(), source_id=source)
        return Anchor(row, uuid4(), edition, text, "¶1", "https://example.org/", True)

    def generated(first, second):
        return json.dumps(
            dict(
                entry="treatment",
                scope="Trial",
                limits="Abstract",
                findings=[
                    dict(index=i, wording="Finding", quote=q)
                    for i, q in enumerate([first, second], 1)
                ],
            )
        )

    comparator = "compared with placebo"
    pain = "Pain was unchanged"
    sleep = "Sleep was unchanged"
    rows = [passage(f"{outcome} {comparator}.") for outcome in [pain, sleep]]
    with pytest.raises(ValueError, match="Unbound sentence"):
        _checked(generated(comparator, sleep), data, rows)

    # Distinct effects can be extracted from one multi-outcome sentence.
    combined = f"{pain} and {sleep} {comparator}."
    rows = [passage(combined), passage(combined)]
    with pytest.raises(ValueError, match="Unbound sentence"):
        _checked(generated(pain, pain), data, rows)
    citations = _checked(generated(pain, sleep), data, rows).citations
    assert [c.quote for c in citations] == [pain, sleep]
    assert all(c.excerpt == combined and c.scope_note is None for c in citations)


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
