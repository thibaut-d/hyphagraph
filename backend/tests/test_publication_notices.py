"""Retractions: read at import, checked later, shown, undoable. Concerns are only listed."""
from uuid import uuid4
from xml.etree import ElementTree as ET

import pytest
from sqlalchemy import select

from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.services.document_extraction_discovery import create_source_from_pubmed_article
from app.services.pubmed_fetcher import PubMedFetcher
from app.services.source_service import SourceService
from app.utils.publication_notices import concerns_from_xml, notice_from_xml, publication_notice
from scripts.check_publication_notices import check, undo

CONCERN = '<CommentsCorrections RefType="ExpressionOfConcernIn"><RefSource>J. 2020</RefSource><PMID>7</PMID></CommentsCorrections>'
RETRACTION = '<CommentsCorrections RefType="RetractionIn"><RefSource>J. 2026</RefSource><PMID>9</PMID></CommentsCorrections>'
OTHERS = (
    '<CommentsCorrections RefType="ErratumIn"><RefSource>J</RefSource><PMID>5</PMID></CommentsCorrections>'
    '<CommentsCorrections RefType="RetractionOf"><RefSource>J</RefSource><PMID>6</PMID></CommentsCorrections>'
)


def _xml(links="", types="<PublicationType>Journal Article</PublicationType>"):
    return (
        "<PubmedArticleSet><PubmedArticle><MedlineCitation><PMID>1</PMID><Article>"
        f"<ArticleTitle>Trial</ArticleTitle><PublicationTypeList>{types}</PublicationTypeList></Article>"
        f"<CommentsCorrectionsList>{links}</CommentsCorrectionsList></MedlineCitation></PubmedArticle></PubmedArticleSet>"
    )


def _notice(*args):
    return notice_from_xml(ET.fromstring(_xml(*args)).find("PubmedArticle"))


def test_only_a_retraction_of_this_article_counts():
    assert _notice(OTHERS) is None  # a correction, or this record being itself a notice
    assert _notice(CONCERN) is None  # the journal may have rescinded it
    assert concerns_from_xml(ET.fromstring(_xml(CONCERN)).find("PubmedArticle")) == ["7"]
    assert _notice(CONCERN + RETRACTION) == {"status": "retracted", "pmid": "9", "reference": "J. 2026"}
    assert _notice("", "<PublicationType>Retracted Publication</PublicationType>") == {"status": "retracted"}


def test_sources_excluded_before_the_notice_was_recorded_are_still_announced():
    assert publication_notice(None) is None
    assert publication_notice({"study_design": "trial"}) is None
    assert publication_notice({"study_design": "withdrawn"}) == {"status": "withdrawn"}
    assert publication_notice(
        {"study_design": "withdrawn", "publication_types": ["Retracted Publication"]}
    ) == {"status": "retracted"}
    assert publication_notice({"publication_notice": {"status": "retracted", "pmid": "7"}})["pmid"] == "7"


@pytest.mark.asyncio
async def test_import_stores_the_notice_and_the_source_page_receives_it(db_session):
    types = "<PublicationType>Retracted Publication</PublicationType>"
    article = PubMedFetcher()._parse_pubmed_xml(_xml(RETRACTION, types), "1")
    source_id = await create_source_from_pubmed_article(db_session, article=article, user_id=None, trust_level=0.5)
    read = await SourceService(db_session).get(source_id)
    assert read.publication_notice.status == "retracted" and read.publication_notice.pmid == "9"
    assert read.source_metadata["study_design"] == "withdrawn"


async def _source(db, metadata, current=True):
    source = Source(id=uuid4())
    db.add(source)
    await db.flush()
    db.add(SourceRevision(
        id=uuid4(), source_id=source.id, kind="study", title="t", url="u", status="confirmed",
        is_current=current, source_metadata=metadata,
    ))
    await db.commit()
    return source.id


async def _metadata(db, source_id):
    return (await db.execute(
        select(SourceRevision.source_metadata).where(SourceRevision.source_id == source_id)
    )).scalar_one()


@pytest.mark.asyncio
async def test_check_marks_new_notices_once_and_undo_restores(db_session):
    before = {
        "trial": {"pmid": "1", "study_design": "trial", "publication_types": ["Randomized Controlled Trial"]},
        "review": {"pmid": "2", "study_design": "review"},
        "clean": {"pmid": "3", "study_design": "trial"},
        "offline": {"doi": "x"},
    }
    ids = {name: await _source(db_session, metadata) for name, metadata in before.items()}
    await _source(db_session, {"pmid": "4"}, current=False)
    found = {"1": {"status": "retracted", "pmid": "9"}}
    asked = []

    async def fetch(pmids):
        asked.append(pmids)
        return found, {"2": ["7"]}, {"1", "2"}

    report = await check(db_session, False, None, fetch)
    assert asked == [["1", "2", "3"]] and report["written"] == 0 and len(report["new"]) == 1
    assert report["to_read"] == {"2": ["7"]}
    assert report["unknown_to_pubmed"] == ["3"] and report["without_pmid"] == 1
    assert await _metadata(db_session, ids["trial"]) == before["trial"]

    assert (await check(db_session, True, "r", fetch))["written"] == 1
    trial = await _metadata(db_session, ids["trial"])
    assert trial["study_design"] == "withdrawn" and "Retracted Publication" in trial["publication_types"]
    read = await SourceService(db_session).get(ids["trial"])  # the page must still open
    assert read.publication_notice.pmid == "9"
    assert await _metadata(db_session, ids["review"]) == before["review"]
    assert await _metadata(db_session, ids["clean"]) == before["clean"]
    assert (await check(db_session, True, "r2", fetch))["new"] == []

    assert (await undo(db_session, "r"))["undone"] == 1
    for name, metadata in before.items():
        assert await _metadata(db_session, ids[name]) == metadata


@pytest.mark.asyncio
async def test_undo_of_a_later_run_gives_back_the_earlier_notice(db_session):
    source = await _source(db_session, {"pmid": "1", "study_design": "trial"})

    def fetch(notice):
        async def run(_):
            return {"1": notice}, {}, {"1"}
        return run

    await check(db_session, True, "a", fetch({"status": "retracted"}))
    first = await _metadata(db_session, source)
    await check(db_session, True, "b", fetch({"status": "retracted", "pmid": "9"}))
    assert (await SourceService(db_session).get(source)).publication_notice.pmid == "9"
    await undo(db_session, "b")
    assert await _metadata(db_session, source) == first
