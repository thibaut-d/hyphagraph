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
