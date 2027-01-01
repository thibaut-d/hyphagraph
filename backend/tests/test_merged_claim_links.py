"""A saved link to a result must survive the merge of one of its entities (TODO.md, PERS-16)."""
import pytest
from sqlalchemy import select

from app.models.entity_merge_record import EntityMergeRecord
from app.schemas.entity import EntityWrite
from app.schemas.relation import RelationWrite, RoleRevisionWrite
from app.schemas.source import SourceWrite
from app.services.entity_merge_service import EntityMergeService
from app.services.entity_service import EntityService
from app.services.explanation_service import ExplanationService
from app.services.inference_service import InferenceService
from app.services.relation_service import RelationService
from app.services.source_service import SourceService


async def _graph(db, *slugs):
    entities = {s: await EntityService(db).create(EntityWrite(slug=s)) for s in slugs}
    source = await SourceService(db).create(SourceWrite(kind="study", title="T", url="https://example.com/t"))
    return entities, source


async def _treats(db, source, agent, target):
    relation = await RelationService(db).create(
        RelationWrite(
            source_id=source.id, kind="treats", direction="supports", confidence=0.8,
            roles=[RoleRevisionWrite(entity_id=agent.id, role_type="agent"),
                   RoleRevisionWrite(entity_id=target.id, role_type="target")],
        )
    )
    await db.commit()
    return relation


async def _claim_of(db, entity, relation):
    read = await InferenceService(db).infer_for_entity(entity.id)
    return next(c.claim_id for c in read.claim_inferences if relation.id in c.relation_ids)


async def _merge(db, source, target):
    await EntityMergeService(db).merge_entities(source.id, target.id)


@pytest.mark.asyncio
class TestFormerClaimLinks:
    async def test_link_opens_the_claim_that_received_the_findings(self, db_session):
        e, src = await _graph(db_session, "pregabalin", "edema", "oedema")
        moved = await _treats(db_session, src, e["pregabalin"], e["edema"])
        kept = await _treats(db_session, src, e["pregabalin"], e["oedema"])
        old = await _claim_of(db_session, e["edema"], moved)
        await _merge(db_session, e["edema"], e["oedema"])
        now = await _claim_of(db_session, e["oedema"], moved)
        assert now != old

        # From the merged record, and from the page of the other participant.
        for entity in (e["oedema"], e["pregabalin"]):
            result = await ExplanationService(db_session).explain_claim(entity.id, old)
            assert result.claim.claim_id == now
            assert set(result.claim.relation_ids) == {moved.id, kept.id}

    async def test_link_survives_successive_merges_and_both_participants(self, db_session):
        e, src = await _graph(db_session, "drug-a", "drug-b", "pain-x", "pain-y", "pain-z")
        relation = await _treats(db_session, src, e["drug-a"], e["pain-x"])
        ids = [await _claim_of(db_session, e["pain-x"], relation)]
        for source, target, page in (("pain-x", "pain-y", "pain-y"), ("drug-a", "drug-b", "pain-y"), ("pain-y", "pain-z", "pain-z")):
            await _merge(db_session, e[source], e[target])
            ids.append(await _claim_of(db_session, e[page], relation))
        assert len(set(ids)) == 4
        for old in ids:
            result = await ExplanationService(db_session).explain_claim(e["pain-z"].id, old)
            assert result.claim.claim_id == ids[-1]

    async def test_unknown_or_undone_ids_stay_not_found(self, db_session):
        e, src = await _graph(db_session, "pregabalin", "edema", "oedema")
        relation = await _treats(db_session, src, e["pregabalin"], e["edema"])
        await _treats(db_session, src, e["pregabalin"], e["oedema"])
        old = await _claim_of(db_session, e["edema"], relation)
        await _merge(db_session, e["edema"], e["oedema"])
        with pytest.raises(ValueError):
            await ExplanationService(db_session).explain_claim(e["oedema"].id, "0" * 16)
        record = (await db_session.execute(select(EntityMergeRecord))).scalar_one()
        await EntityMergeService(db_session).undo_merge(record.id)
        await db_session.commit()
        with pytest.raises(ValueError):
            await ExplanationService(db_session).explain_claim(e["oedema"].id, old)
        restored = await ExplanationService(db_session).explain_claim(e["edema"].id, old)
        assert restored.claim.claim_id == old
