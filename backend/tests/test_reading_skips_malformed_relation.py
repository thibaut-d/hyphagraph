"""A malformed relation is left out of a reading instead of failing it (prod 2026-12-04)."""
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.schemas.relation import RelationRead
from app.services.inference import read_models


def _relation(scope):
    revision = SimpleNamespace(is_current=True, roles=[], scope=scope)
    return SimpleNamespace(id=uuid4(), revisions=[revision])


@pytest.mark.asyncio
async def test_malformed_relation_is_left_out(monkeypatch, db_session):
    from pydantic import BaseModel

    class Strict(BaseModel):
        scope: dict[str, str]

    def fake_read(relation, current_revision, entity_slug_map):
        Strict(scope=current_revision.scope)  # raises ValidationError on a nested object
        now = datetime.now(timezone.utc)
        return RelationRead(
            id=relation.id,
            source_id=uuid4(),
            created_at=now,
            updated_at=now,
            roles=current_revision.roles,
            scope=current_revision.scope,
        )

    monkeypatch.setattr(read_models, "relation_to_read", fake_read)
    good, bad = _relation({"population": "adults"}), _relation({"direction_audit": {"run": "r"}})

    readings = await read_models.relation_reads(db_session, [good, bad])
    assert [reading.id for reading in readings] == [good.id]
