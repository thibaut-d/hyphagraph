from uuid import uuid4
from xml.etree import ElementTree as ET

import pytest

from app.schemas.passage import ArticleIndex, ArticleLocation, TranscriptionRef
from app.schemas.physician_preparation import PrepareQuestion
from app.schemas.relation import RelationRead
from app.services import publication_passages as service
from app.services.physician_preparation import _prompt, anchor
from scripts.index_article_locations import blocks, identifiers, locate

STAT = "−2.40 [−3.30, −1.50]"
SENTENCE = f"The difference between the two study groups at the last follow-up was {STAT} points."
NOTE = "Context added by the extractor. " + SENTENCE


def find(xml, note=NOTE, stat=STAT):
    return locate(list(blocks(ET.fromstring(f"<article><body>{xml}</body></article>"))), note, stat)


def test_scoped_text_keeps_only_the_exact_article_sentence():
    xml = f'<sec id="s4"><p>Earlier text.</p><p>Another result. {SENTENCE}</p></sec>'
    result, point = find(xml)
    assert result == "paragraph" and point.position == 2 and point.start == len("Another result. ")
    assert NOTE[point.note_start : point.note_start + point.length] == SENTENCE
    assert find(xml + xml.replace("s4", "s5")) == ("ambiguous", None)
    assert find(xml, NOTE + " " + SENTENCE) == ("ambiguous", None)
    assert find(xml, NOTE.replace("−", "-")) == ("missing", None)
    assert find(xml, stat=STAT[1:]) == ("missing", None)
    assert find(xml.replace(' id="s4"', "")) == ("missing", None)
    assert find(xml, STAT) == ("missing", None)


def test_figure_requires_caption_text_not_an_image_or_mention():
    assert find('<fig id="f"><graphic/></fig>') == ("missing", None)
    assert find(f'<fig id="f"><caption><p>{SENTENCE}</p></caption></fig>')[0] == "caption"


def test_whole_row_and_logical_column_with_spans():
    xml = f"""<table-wrap id="t"><label>Table 2</label><table>
    <thead><tr><th rowspan="2">Measure</th><th colspan="3">Results</th></tr>
    <tr><th>Group</th><th>Count</th><th>SMD</th></tr></thead>
    <tbody><tr><td rowspan="2">Pain</td><td colspan="3">Last follow-up</td></tr>
    <tr><td>Verum</td><td>36</td><td>{STAT}</td></tr></tbody></table></table-wrap>"""
    note = "Analysis. Verum | 36 | " + STAT
    kind, point = find(xml, note)
    assert (
        kind == "row" and point.position == 2 and point.column == 4 and point.column_label == "SMD"
    )
    assert find(xml, note.replace("36", "37")) == ("missing", None)
    assert find(xml.replace('rowspan="2"', 'rowspan="0"'), note)[1].column is None
    assert find(xml.replace("Verum", "Not Verum"), note) == ("missing", None)
    assert find(xml + xml.replace('id="t"', 'id="u"'), note) == ("ambiguous", None)
    ref = TranscriptionRef(
        pmid="123",
        pmcid="PMC4",
        source_revision_id=uuid4(),
        relation_revision_id=uuid4(),
        line=1,
        article=ArticleLocation(
            **point.model_dump(), document_sha256="b" * 64, excerpt=note[point.note_start :]
        ),
    )
    match = anchor(RelationRead.model_construct(status="confirmed", transcription_ref=ref), None)
    assert match.locator == "PMC4 · Table 2 · row 2 · col. 4 (SMD)"
    prompt = _prompt(PrepareQuestion(question="What was measured?", language="en"), [match])
    assert match.locator in prompt and match.excerpt in prompt and "Analysis." not in prompt


def test_duplicate_article_identity_is_rejected():
    ids = '<article-id pub-id-type="pmid">123</article-id><article-id pub-id-type="doi">test</article-id><article-id pub-id-type="pmcid">PMC4</article-id>'

    def parsed(s):
        return identifiers(
            ET.fromstring(f"<article><front><article-meta>{s}</article-meta></front></article>")
        )

    assert parsed(ids)["pmid"] == "123"
    assert not parsed(ids + ids)


def test_runtime_binding_fails_closed_on_drift(monkeypatch):
    _, point = find(f'<sec id="sec"><p>{SENTENCE}</p></sec>')
    key = service.scientific_key(
        "treats", "neutral", {"timeframe": "week 4"}, {"assertion_text": NOTE}, [("agent", "x")]
    )
    index = ArticleIndex(
        pmcid="PMC4",
        doi="test",
        document_sha256="b" * 64,
        title_sha256=service.digest("title"),
        matches={key: point},
        ambiguous=["c" * 64],
    )
    monkeypatch.setattr(service, "article_index", lambda: {"123": index})

    def ref(pmcid="PMC4"):
        return TranscriptionRef(
            pmid="123",
            pmcid=pmcid,
            source_revision_id=uuid4(),
            relation_revision_id=uuid4(),
            line=1,
        )

    original = ref()
    service.attach_article(original, key, "title", "test", NOTE)
    assert original.article.excerpt == SENTENCE
    row = RelationRead.model_construct(
        status="confirmed", transcription_ref=original, evidence_context={"assertion_text": NOTE}
    )
    match = anchor(row, None)
    assert match.excerpt == match.document.excerpt == SENTENCE
    assert match.document.kind == "pmc" and match.document.sha256 == index.document_sha256
    assert match.url == "https://pmc.ncbi.nlm.nih.gov/articles/PMC4/#sec"
    assert match.source_revision == original.source_revision_id
    assert match.revision == original.relation_revision_id
    assert not anchor(row.model_copy(update={"transcription_ref": ref()}), None)
    ambiguous_ref = original.model_copy(update={"ambiguous": True})
    assert not anchor(row.model_copy(update={"transcription_ref": ambiguous_ref}), None)
    changed = service.scientific_key(
        "treats", "neutral", {"timeframe": "week 8"}, {"assertion_text": NOTE}, [("agent", "x")]
    )
    for r, k, title, doi in [
        (ref(), changed, "title", "test"),
        (ref(), key, "other", "test"),
        (ref(), key, "title", "different"),
        (ref("PMC99"), key, "title", "test"),
    ]:
        service.attach_article(r, k, title, doi, NOTE)
        assert not r.article
    ambiguous = ref()
    service.attach_article(ambiguous, "c" * 64, "title", "test", NOTE)
    assert ambiguous.ambiguous and not ambiguous.article
    with pytest.raises(ValueError, match="coordinate"):
        service.attach_article(ref(), key, "title", "test", NOTE.replace("−", "-"))
