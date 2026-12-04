"""The direction audit writes its trace where every read of the relation accepts it."""
import importlib.util
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from app.schemas.relation import RelationRead
from app.utils.relation_context import split_relation_context_payload

spec = importlib.util.spec_from_file_location(
    "audit_finding_direction", Path(__file__).resolve().parents[1] / "scripts" / "audit_finding_direction.py")
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


def _read(stored_scope):
    scope, context = split_relation_context_payload(stored_scope)
    now = datetime.now(timezone.utc)
    return RelationRead(id=uuid4(), created_at=now, updated_at=now, source_id=uuid4(), kind="treats",
                        direction="contradicts", scope=scope, evidence_context=context, roles=[])


def test_audited_scope_stays_readable_and_undo_restores_it():
    """Prod 2026-12-04: scope.direction_audit (an object at the top level) made the
    fibromyalgia reading answer 422."""
    stored = {"population": "adults", "evidence_context": {"statement_kind": "finding", "finding_polarity": "supports"}}
    audited = audit.audited_scope(stored, "contradicts", "r1", "worse than placebo")

    read = _read(audited)
    assert read.evidence_context["direction_audit"]["run"] == "r1"
    assert read.evidence_context["finding_polarity"] == "contradicts"
    assert stored["evidence_context"]["finding_polarity"] == "supports"  # input left untouched

    restored, previous = audit.restored_scope(audited)
    assert previous == "supports" and restored == stored
