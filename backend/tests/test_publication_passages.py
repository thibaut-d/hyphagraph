import hashlib

import pytest

from app.services.publication_passages import catalogue
from scripts.verify_publication_passages import verify


@pytest.fixture
def example():
    entry = next(iter(catalogue().values())).model_copy(deep=True)
    entry.title = "Trial"
    entry.publication_url = "https://pubmed.ncbi.nlm.nih.gov/12/"
    p = entry.passage
    raw = f"""<article><front><article-meta>
    <article-id pub-id-type="doi">{p.doi}</article-id>
    <article-id pub-id-type="pmid">12</article-id>
    <article-id pub-id-type="pmcid">PMC13033417</article-id>
    <title-group><article-title>Trial</article-title></title-group>
    </article-meta></front><body><sec id="{p.block}">
    <p>Effect  on <italic>sleep</italic> uncertain</p></sec>
    <table-wrap id="t"><table><tbody><tr><td>A</td><td>12</td></tr></tbody></table></table-wrap>
    </body></article>""".encode()
    p.document_sha256 = hashlib.sha256(raw).hexdigest()
    p.excerpt = "sleep uncertain"
    p.start = 10
    return entry, raw


def test_replay_exact_edition_and_cell(example):
    entry, raw = example
    verify(entry, raw)
    with pytest.raises(ValueError, match="version"):
        verify(entry, raw + b" ")
    p = entry.passage
    entry.passage = type(p).model_validate(
        {
            **p.model_dump(),
            "column": 2,
            "block": "t",
            "url": f"https://example.org/{p.doi}/#t",
            "start": 0,
            "excerpt": "12",
        }
    )
    verify(entry, raw)
    with pytest.raises(ValueError, match="publisher link"):
        entry.passage.url = "https://example.org/wrong/#t"
        verify(entry, raw)
    entry.passage.url = f"https://example.org/{p.doi}/#t"
    for col in [1, 3]:
        entry.passage.column = col
        with pytest.raises(ValueError):
            verify(entry, raw)


@pytest.mark.parametrize(
    "field,value", [("start", 9), ("excerpt", "sleep improved"), ("position", 2), ("doi", "wrong")]
)
def test_mismatched_text_or_coordinates(example, field, value):
    entry, raw = example
    setattr(entry.passage, field, value)
    with pytest.raises(ValueError):
        verify(entry, raw)


def test_ambiguous_block_and_publication(example):
    entry, raw = example
    duplicate = raw.replace(b"</body>", f'<sec id="{entry.passage.block}"/></body>'.encode())
    entry.passage.document_sha256 = hashlib.sha256(duplicate).hexdigest()
    with pytest.raises(ValueError, match="ambiguous"):
        verify(entry, duplicate)
    entry.title = "Another report"
    with pytest.raises(ValueError, match="identity"):
        verify(entry, duplicate)


@pytest.fixture
def pubmed_example(example):
    entry, _ = example
    p = entry.passage
    entry.passage = type(p).model_validate(
        {
            **p.model_dump(),
            "block": "abstract",
            "position": 2,
            "url": entry.publication_url + "#abstract",
        }
    )
    p = entry.passage
    raw = f"""<PubmedArticle><MedlineCitation><PMID>12</PMID><Article>
    <ArticleTitle>Trial</ArticleTitle>
    <Journal><JournalIssue><PubDate><Year>{entry.year}</Year></PubDate></JournalIssue></Journal>
    <ELocationID EIdType="doi">{p.doi}</ELocationID>
    <Abstract><AbstractText>Background</AbstractText>
    <AbstractText Label="RESULTS">α  dose of <i>sleep</i> uncertain</AbstractText></Abstract>
    </Article></MedlineCitation><PubmedData><ArticleIdList>
    <ArticleId IdType="doi">{p.doi}</ArticleId><ArticleId IdType="pubmed">12</ArticleId>
    </ArticleIdList></PubmedData></PubmedArticle>""".encode()
    p.document_sha256 = hashlib.sha256(raw).hexdigest()
    return entry, raw


def test_replay_one_pubmed_article(pubmed_example):
    entry, raw = pubmed_example
    verify(entry, raw)
    with pytest.raises(ValueError, match="version"):
        verify(entry, raw + b" ")
    entry.year += 1
    with pytest.raises(ValueError, match="identity"):
        verify(entry, raw)


def test_replay_an_older_record_without_electronic_location(pubmed_example):
    entry, raw = pubmed_example
    doi = entry.passage.doi
    old = raw.replace(f'<ELocationID EIdType="doi">{doi}</ELocationID>'.encode(), b"")
    assert old != raw
    entry.passage.document_sha256 = hashlib.sha256(old).hexdigest()
    verify(entry, old)


@pytest.mark.parametrize(
    "field,value",
    [
        ("start", 11),
        ("position", 1),
        ("position", 3),
        ("column", 1),
        ("url", "https://pubmed.ncbi.nlm.nih.gov/13/#abstract"),
        ("block", "other"),
        ("doi", "other"),
    ],
)
def test_wrong_pubmed_passage(pubmed_example, field, value):
    entry, raw = pubmed_example
    if field == "block":
        entry.passage = entry.passage.model_copy(
            update={"block": value, "url": entry.publication_url + "#" + value}
        )
    else:
        setattr(entry.passage, field, value)
    with pytest.raises(ValueError):
        verify(entry, raw)


@pytest.mark.parametrize(
    "before,after",
    [
        (b"</Abstract>", b"</Abstract><Abstract/>"),
        (b"</PMID>", b"</PMID><PMID>12</PMID>"),
        (b">12</ArticleId>", b">13</ArticleId>"),
        (b">Trial<", b">Other title<"),
        (b"uncertain", b"uncertain sleep uncertain"),
    ],
)
def test_wrong_pubmed_record(pubmed_example, before, after):
    entry, raw = pubmed_example
    altered = raw.replace(before, after)
    entry.passage.document_sha256 = hashlib.sha256(altered).hexdigest()
    with pytest.raises(ValueError):
        verify(entry, altered)


def test_pubmed_nonbreaking_space_in_title(pubmed_example):
    entry, raw = pubmed_example
    title = "Trend from 2004\u00a0to 2014"
    raw = raw.replace(b">Trial<", f">{title}<".encode())
    entry.passage.document_sha256 = hashlib.sha256(raw).hexdigest()
    entry.title = title
    verify(entry, raw)
    assert entry.title == title
    entry.title = "Trend from 2004 to 2014"
    verify(entry, raw)
    entry.title = "Trend from 2004 to 2015"
    with pytest.raises(ValueError, match="identity"):
        verify(entry, raw)


def test_pmc_html_fragment_requires_a_known_edition_and_position(example, monkeypatch):
    from scripts.verify_publication_passages import PMC_SECTION_ANCHORS

    entry, raw = example
    p = entry.passage
    raw = raw.replace(f'<sec id="{p.block}">'.encode(), b"<sec>")
    p.document_sha256 = hashlib.sha256(raw).hexdigest()
    entry.passage = type(p).model_validate(
        {
            **p.model_dump(),
            "block": "sec1",
            "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC13033417/#sec1",
        }
    )
    p = entry.passage
    with pytest.raises(ValueError, match="missing"):
        verify(entry, raw)
    key = (p.document_sha256, p.block)
    monkeypatch.setitem(PMC_SECTION_ANCHORS, key, (p.url, 1, 1))
    verify(entry, raw)
    for position in (0, 2):
        monkeypatch.setitem(PMC_SECTION_ANCHORS, key, (p.url, position, 1))
        with pytest.raises(ValueError, match="missing"):
            verify(entry, raw)
    monkeypatch.setitem(PMC_SECTION_ANCHORS, key, (p.url, 1, 2))
    with pytest.raises(ValueError, match="missing"):
        verify(entry, raw)
    monkeypatch.setitem(PMC_SECTION_ANCHORS, key, (p.url, 1, 1))
    p.url = p.url.replace("#sec1", "?other#sec1")
    with pytest.raises(ValueError, match="missing"):
        verify(entry, raw)
    p.url = p.url.replace("?other#sec1", "#sec1")
    for fragment in (b'<sec id="explicit">', b'<sec><title id="sec1">Heading</title>'):
        changed = raw.replace(b"<sec>", fragment)
        p.document_sha256 = hashlib.sha256(changed).hexdigest()
        monkeypatch.setitem(PMC_SECTION_ANCHORS, (p.document_sha256, p.block), (p.url, 1, 1))
        with pytest.raises(ValueError, match="missing"):
            verify(entry, changed)


@pytest.mark.parametrize(
    ("pmc", "ordinal", "paragraph"),
    [("PMC6065119", 12, 1), ("PMC9282723", 17, 4)],
)
def test_pmc_section_pins_match_both_findings_and_no_other_paragraph(pmc, ordinal, paragraph):
    from xml.etree import ElementTree as ET

    from scripts.verify_publication_passages import block_text

    url = f"https://pmc.ncbi.nlm.nih.gov/articles/{pmc}/#sec{ordinal}"
    entries = [e.passage for e in catalogue().values() if e.passage.url == url]
    assert len(entries) == 2
    assert entries[0].start != entries[1].start
    article = ET.Element("article")
    for section in range(1, ordinal + 1):
        parent = ET.SubElement(article, "sec")
        for index in range(1, paragraph + 2):
            ET.SubElement(parent, "p").text = f"{section}.{index}"
    for passage in entries:
        assert block_text(article, passage) == f"{ordinal}.{paragraph}"
        for delta in [{"position": paragraph + 1}, {"document_sha256": "0" * 64}]:
            with pytest.raises(ValueError, match="missing"):
                block_text(article, passage.model_copy(update=delta))
