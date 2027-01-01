"""A recorded passage must stay attached after a merge of one of its entities (TODO.md, PERS-18)."""
import pytest
from sqlalchemy import select

from app.models.entity_merge_record import EntityMergeRecord
from app.models.source_revision import SourceRevision
from app.schemas.entity import EntityWrite
from app.schemas.relation import RelationWrite, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services import publication_passages
from app.services.entity_merge_service import EntityMergeService
from app.services.entity_service import EntityService
from app.services.relation_service import RelationService
from app.services.source_service import SourceService


@pytest.fixture
async def finding(db_session, monkeypatch):
    """A relation whose passage was recorded before any merge."""
    db = db_session
    slugs = ("moxibustion", "ibs-with-diarrhoea", "ibs-d", "ibs-diarrhoea-type", "anxiety")
    entities = {s: await EntityService(db).create(EntityWrite(slug=s)) for s in slugs}
    source = await SourceService(db).create(
        SourceWrite(kind="study", title="T", year=2022, url="https://example.com/t")
    )
    created = await RelationService(db).create(
        RelationWrite(
            source_id=source.id, kind="treats", direction="neutral", confidence=0.8,
            evidence_context={"assertion_text": "HAMA -8.66"},
            roles=[RoleRevisionWrite(entity_id=entities["moxibustion"].id, role_type="agent"),
                   RoleRevisionWrite(entity_id=entities["ibs-with-diarrhoea"].id, role_type="condition"),
                   RoleRevisionWrite(entity_id=entities["anxiety"].id, role_type="target")],
        )
    )
    await db.commit()

    async def read():
        return await RelationService(db).get(created.id)

    key = publication_passages.finding_key(await read())
    row = await db.scalar(select(SourceRevision).where(SourceRevision.source_id == source.id))
    entry = next(iter(publication_passages.catalogue().values())).model_copy(
        update=dict(publication_url=row.url, title=row.title, year=row.year, finding_sha256=key),
        deep=True,
    )
    monkeypatch.setattr(publication_passages, "catalogue", lambda: {(row.url, key): entry})

    async def merge(source_slug, target_slug):
        await EntityMergeService(db).merge_entities(
            entities[source_slug].id, entities[target_slug].id
        )

    return read, merge, entry


@pytest.mark.asyncio
async def test_passage_survives_one_then_two_merges(finding):
    read, merge, entry = finding
    assert (await read()).passage.excerpt == entry.passage.excerpt
    for source, target in (("ibs-with-diarrhoea", "ibs-d"), ("ibs-d", "ibs-diarrhoea-type")):
        await merge(source, target)
        relation = await read()
        assert relation.passage.excerpt == entry.passage.excerpt
        # The passage is found under the former slug; the reader still gets the current one.
        assert target in {role.entity_slug for role in relation.roles}


@pytest.mark.asyncio
async def test_only_the_merge_record_gives_a_former_slug(finding, db_session):
    read, merge, _ = finding
    await merge("ibs-with-diarrhoea", "ibs-d")
    record = await db_session.scalar(select(EntityMergeRecord))
    record.moved_role_ids = []
    await db_session.commit()
    assert (await read()).passage is None


@pytest.mark.asyncio
async def test_a_changed_finding_is_not_matched(finding, db_session):
    read, merge, entry = finding
    await merge("ibs-with-diarrhoea", "ibs-d")
    relation = await read()
    relation.evidence_context = {"assertion_text": "HAMA -1.00"}
    await publication_passages.attach_passages(db_session, [relation])
    assert relation.passage is None
