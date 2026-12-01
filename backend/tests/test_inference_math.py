"""
Tests for inference math primitives.

Covers:
- normalize_direction: canonical direction mapping
- compute_confidence / compute_disagreement
- _find_existing_pmids: PMID deduplication against live DB
"""
import pytest
from unittest.mock import MagicMock
from uuid import uuid4

from app.services.inference.math import (
    normalize_direction,
    compute_confidence,
    compute_disagreement,
)


# ---------------------------------------------------------------------------
# normalize_direction
# ---------------------------------------------------------------------------

class TestNormalizeDirection:
    def test_positive_maps_to_supports(self):
        assert normalize_direction("positive") == "supports"

    def test_supports_stays_supports(self):
        assert normalize_direction("supports") == "supports"

    def test_negative_maps_to_contradicts(self):
        assert normalize_direction("negative") == "contradicts"

    def test_contradicts_stays_contradicts(self):
        assert normalize_direction("contradicts") == "contradicts"

    def test_none_maps_to_neutral(self):
        assert normalize_direction(None) == "neutral"

    def test_neutral_stays_neutral(self):
        assert normalize_direction("neutral") == "neutral"

    def test_unknown_value_defaults_to_neutral(self):
        # Since M8 fix: unrecognised values are warned + normalised to "neutral"
        assert normalize_direction("unknown_value") == "neutral"

    def test_empty_string_maps_to_neutral(self):
        assert normalize_direction("") == "neutral"


# ---------------------------------------------------------------------------
# compute_confidence
# ---------------------------------------------------------------------------

class TestComputeConfidence:
    def test_zero_coverage_returns_zero(self):
        assert compute_confidence(0.0) == 0.0

    def test_negative_coverage_returns_zero(self):
        assert compute_confidence(-1.0) == 0.0

    def test_positive_coverage_returns_value_in_0_1(self):
        result = compute_confidence(1.0)
        assert 0 < result < 1

    def test_higher_coverage_gives_higher_confidence(self):
        assert compute_confidence(2.0) > compute_confidence(1.0)


# ---------------------------------------------------------------------------
# compute_disagreement
# ---------------------------------------------------------------------------

class TestComputeDisagreement:
    def test_empty_list_returns_zero(self):
        assert compute_disagreement([]) == 0.0

    def test_full_agreement_returns_zero(self):
        assert compute_disagreement([(1.0, 1.0), (1.0, 1.0)]) == pytest.approx(0.0)

    def test_full_cancellation_returns_one(self):
        assert compute_disagreement([(1.0, 1.0), (1.0, -1.0)]) == pytest.approx(1.0)

    def test_partial_disagreement_is_in_range(self):
        result = compute_disagreement([(2.0, 1.0), (1.0, -1.0)])
        assert 0.0 < result < 1.0

    def test_null_findings_carry_no_direction(self):
        assert compute_disagreement([(1.0, 1.0), (5.0, 0.0)]) == pytest.approx(0.0)


# ---------------------------------------------------------------------------
# _find_existing_pmids — DB-backed test
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
class TestFindExistingPmids:
    async def test_empty_pmids_returns_empty_set(self, db_session):
        from app.services.document_extraction_discovery import _find_existing_pmids
        result = await _find_existing_pmids(db_session, [], user_id=None)
        assert result == set()

    async def test_no_existing_sources_returns_empty_set(self, db_session):
        from app.services.document_extraction_discovery import _find_existing_pmids
        result = await _find_existing_pmids(db_session, ["12345678"], user_id=uuid4())
        assert result == set()

    async def test_existing_pmid_is_found(self, db_session):
        from app.services.document_extraction_discovery import _find_existing_pmids
        from app.services.source_service import SourceService
        from app.schemas.source import SourceWrite

        svc = SourceService(db_session)
        await svc.create(
            SourceWrite(
                kind="article",
                title="Test PubMed Source",
                url="https://pubmed.ncbi.nlm.nih.gov/99999999/",
                source_metadata={"pmid": "99999999"},
            ),
            user_id=None,
        )

        result = await _find_existing_pmids(db_session, ["99999999"], user_id=None)
        assert "99999999" in result

    async def test_pmid_from_other_user_is_not_returned(self, db_session):
        from app.services.document_extraction_discovery import _find_existing_pmids
        from app.services.source_service import SourceService
        from app.schemas.source import SourceWrite

        svc = SourceService(db_session)
        # Create without user attribution (user_id=None)
        await svc.create(
            SourceWrite(
                kind="article",
                title="No User Source",
                url="https://pubmed.ncbi.nlm.nih.gov/88888888/",
                source_metadata={"pmid": "88888888"},
            ),
            user_id=None,
        )

        # Query with a different (non-None) user id should not find it
        result = await _find_existing_pmids(db_session, ["88888888"], user_id=uuid4())
        assert "88888888" not in result
