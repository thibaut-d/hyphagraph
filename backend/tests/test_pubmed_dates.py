"""The day a source entered PubMed: read at import, filled for earlier sources, undoable."""
from uuid import uuid4
from xml.etree import ElementTree as ET

import pytest
from sqlalchemy import select

from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.services.document_extraction_discovery import create_source_from_pubmed_article
from app.services.pubmed_fetcher import PubMedFetcher
from app.utils.pubmed_dates import pubmed_date_from_summary, pubmed_date_from_xml
from scripts.fill_pubmed_dates import fill, undo

XML = """<PubmedArticleSet><PubmedArticle><MedlineCitation><Article>
  <ArticleTitle>Pregabalin</ArticleTitle></Article></MedlineCitation>
  <PubmedData>
    <ReferenceList><Reference><History>
      <PubMedPubDate PubStatus="entrez"><Year>1999</Year><Month>1</Month><Day>1</Day></PubMedPubDate>
    </History></Reference></ReferenceList>
    <History>
      <PubMedPubDate PubStatus="received"><Year>2026</Year><Month>1</Month><Day>2</Day></PubMedPubDate>
      <PubMedPubDate PubStatus="pubmed"><Year>2026</Year><Month>11</Month><Day>5</Day></PubMedPubDate>
      {entrez}
    </History></PubmedData></PubmedArticle></PubmedArticleSet>"""
ENTREZ = '<PubMedPubDate PubStatus="entrez"><Year>2026</Year><Month>11</Month><Day>3</Day><Hour>6</Hour></PubMedPubDate>'


def _article(entrez: str = ENTREZ):
    return ET.fromstring(XML.format(entrez=entrez)).find("PubmedArticle")


def test_xml_reads_the_record_creation_day_not_a_reference():
    assert pubmed_date_from_xml(_article()) == "2026-11-03"
    assert pubmed_date_from_xml(_article("")) == "2026-11-05"
    assert PubMedFetcher()._parse_pubmed_xml(XML.format(entrez=ENTREZ), "1").pubmed_date == "2026-11-03"


def test_an_impossible_or_missing_date_is_unknown():
    bad = ENTREZ.replace("<Day>3</Day>", "<Day>31</Day>")
    assert pubmed_date_from_xml(_article(bad)) == "2026-11-05"
    assert pubmed_date_from_xml(ET.fromstring("<PubmedArticle/>")) is None
    assert pubmed_date_from_summary({}) is None
    assert pubmed_date_from_summary({"history": [{"pubstatus": "entrez", "date": ""}]}) is None


def test_both_pubmed_services_give_the_same_date():
    summary = {"history": [
        {"pubstatus": "pubmed", "date": "2026/11/05 06:00"}, {"pubstatus": "entrez", "date": "2026/11/03 06:22"},
    ]}
    assert pubmed_date_from_summary(summary) == pubmed_date_from_xml(_article())


@pytest.mark.asyncio
async def test_import_stores_the_date(db_session):
    article = PubMedFetcher()._parse_pubmed_xml(XML.format(entrez=ENTREZ), "1")
    await create_source_from_pubmed_article(db_session, article=article, user_id=None, trust_level=0.5)
    metadata = (await db_session.execute(
        select(SourceRevision.source_metadata).where(SourceRevision.is_current.is_(True))
    )).scalar_one()
    assert metadata["pubmed_date"] == "2026-11-03"


async def _source(db, metadata, current=True):
    source = Source(id=uuid4())
    db.add(source)
    await db.flush()
    revision = SourceRevision(
        id=uuid4(), source_id=source.id, kind="study", title="t", url="u", status="confirmed",
        is_current=current, source_metadata=metadata,
    )
    db.add(revision)
    await db.commit()
    return revision


@pytest.mark.asyncio
async def test_fill_touches_only_missing_dates_and_undo_restores(db_session):
    plain = await _source(db_session, {"pmid": "1", "doi": "d", "study_design": "trial"})
    dated = await _source(db_session, {"pmid": "2", "pubmed_date": "2020-01-01"})
    unknown = await _source(db_session, {"pmid": "3"})
    other = await _source(db_session, {"doi": "x"})
    old = await _source(db_session, {"pmid": "4"}, current=False)
    asked = []

    async def fetch(pmids):
        asked.extend(pmids)
        return {"1": "2026-11-03"}

    report = await fill(db_session, False, None, fetch)
    assert (report["candidates"], report["dated"], report["written"]) == (2, 1, 0)
    assert "pubmed_date" not in plain.source_metadata

    report = await fill(db_session, True, "r1", fetch)
    assert report["written"] == 1 and report["without_date"] == ["3"]
    assert asked == ["1", "3"] * 2
    assert plain.source_metadata == {
        "pmid": "1", "doi": "d", "study_design": "trial", "pubmed_date": "2026-11-03", "pubmed_date_run": "r1",
    }
    assert dated.source_metadata == {"pmid": "2", "pubmed_date": "2020-01-01"}
    assert unknown.source_metadata == {"pmid": "3"}
    assert other.source_metadata == {"doi": "x"}
    assert old.source_metadata == {"pmid": "4"}

    assert (await fill(db_session, True, "r2", fetch))["written"] == 0
    assert (await undo(db_session, "r1"))["undone"] == 1
    assert plain.source_metadata == {"pmid": "1", "doi": "d", "study_design": "trial"}
