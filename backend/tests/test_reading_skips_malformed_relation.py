"""A malformed relation is left out of a reading instead of failing it (prod 2026-12-04)."""

from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.services.inference import read_models


def _relation(scope):
    now = datetime.now(timezone.utc)
    revision = RelationRevision(
        id=uuid4(), created_at=now, is_current=True, status="confirmed", roles=[], scope=scope
    )
    return Relation(id=uuid4(), source_id=uuid4(), created_at=now, revisions=[revision])


@pytest.mark.asyncio
async def test_malformed_relation_is_left_out(db_session, caplog):
    good, bad = _relation({"population": "adults"}), _relation({"direction_audit": {"run": "r"}})

    reads = await read_models.relation_reads(db_session, [good, bad])
    assert [row.id for row in reads] == [good.id]
    assert reads[0].scope == {"population": "adults"}
    assert str(bad.id) in caplog.text
