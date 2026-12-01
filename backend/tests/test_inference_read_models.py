"""
Unit tests for app/services/inference/read_models.py: scope filtering.
"""
from unittest.mock import MagicMock

from app.services.inference.read_models import matches_scope


def _make_relation_mock(*, is_current: bool = True, scope=None):
    """Build a minimal mock Relation with one revision."""
    rev = MagicMock()
    rev.is_current = is_current
    rev.scope = scope
    rev.roles = []
    rel = MagicMock()
    rel.revisions = [rev]
    return rel


class TestMatchesScope:
    def test_no_revisions_returns_false(self):
        rel = MagicMock()
        rel.revisions = []
        assert matches_scope(rel, {"kind": "study"}) is False

    def test_no_current_revision_returns_false(self):
        rev = MagicMock()
        rev.is_current = False
        rel = MagicMock()
        rel.revisions = [rev]
        assert matches_scope(rel, {"kind": "study"}) is False

    def test_current_revision_scope_is_none_returns_false(self):
        rel = _make_relation_mock(is_current=True, scope=None)
        assert matches_scope(rel, {"kind": "study"}) is False

    def test_all_keys_match_returns_true(self):
        rel = _make_relation_mock(is_current=True, scope={"population": "adults", "phase": "3"})
        assert matches_scope(rel, {"population": "adults"}) is True

    def test_one_key_mismatch_returns_false(self):
        rel = _make_relation_mock(is_current=True, scope={"population": "adults"})
        assert matches_scope(rel, {"population": "children"}) is False

    def test_key_absent_in_scope_returns_false(self):
        rel = _make_relation_mock(is_current=True, scope={"population": "adults"})
        assert matches_scope(rel, {"phase": "3"}) is False

    def test_empty_scope_filter_always_matches(self):
        rel = _make_relation_mock(is_current=True, scope={"population": "adults"})
        assert matches_scope(rel, {}) is True
