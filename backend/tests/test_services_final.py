"""
Final working tests for services (no PostgreSQL required).

Tests error handling and critical business rules using mocks.
"""
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.entity import EntityWrite
from app.schemas.source import SourceWrite
from app.services.entity_service import EntityService
from app.services.relation_service import RelationService
from app.services.source_service import SourceService


@pytest.fixture
def mock_db():
    """Mock database session."""
    return AsyncMock(spec=AsyncSession)


@pytest.fixture
def mock_repo():
    """Mock repository."""
    return AsyncMock()


@pytest.mark.asyncio
class TestEntityService:
    """Test EntityService error handling."""

    async def test_get_entity_not_found(self, mock_db, mock_repo):
        """Test getting non-existent entity raises 404."""
        service = EntityService(mock_db)
        service.repo = mock_repo
        mock_repo.get_by_id.return_value = None

        with pytest.raises(HTTPException) as exc_info:
            await service.get(uuid4())

        assert exc_info.value.status_code == 404
        assert "not found" in exc_info.value.detail.lower()

    async def test_update_entity_not_found(self, mock_db, mock_repo):
        """Test updating non-existent entity raises 404."""
        service = EntityService(mock_db)
        service.repo = mock_repo
        mock_repo.get_by_id.return_value = None

        with pytest.raises(HTTPException) as exc_info:
            await service.update(uuid4(), EntityWrite(slug="test"))

        assert exc_info.value.status_code == 404

    async def test_delete_entity_not_found(self, mock_db, mock_repo):
        """Test deleting non-existent entity raises 404."""
        service = EntityService(mock_db)
        service.repo = mock_repo
        mock_repo.get_by_id.return_value = None

        with pytest.raises(HTTPException) as exc_info:
            await service.delete(uuid4())

        assert exc_info.value.status_code == 404

    async def test_create_entity_rollback_on_error(self, mock_db):
        """Test that create rolls back on error."""
        service = EntityService(mock_db)
        payload = EntityWrite(slug="test")

        # Mock flush to raise exception
        mock_db.flush.side_effect = RuntimeError("Database error")

        with pytest.raises(RuntimeError, match="Database error"):
            await service.create(payload)

        mock_db.add.assert_called_once()
        mock_db.flush.assert_awaited_once()
        mock_db.rollback.assert_awaited_once()
        mock_db.commit.assert_not_awaited()


@pytest.mark.asyncio
class TestSourceService:
    """Test SourceService error handling."""

    async def test_get_source_not_found(self, mock_db, mock_repo):
        """Test getting non-existent source raises 404."""
        service = SourceService(mock_db)
        service.repo = mock_repo
        mock_repo.get_by_id.return_value = None

        with pytest.raises(HTTPException) as exc_info:
            await service.get(uuid4())

        assert exc_info.value.status_code == 404

    async def test_update_source_not_found(self, mock_db, mock_repo):
        """Test updating non-existent source raises 404."""
        service = SourceService(mock_db)
        service.repo = mock_repo
        mock_repo.get_by_id.return_value = None

        with pytest.raises(HTTPException) as exc_info:
            await service.update(
                uuid4(),
                SourceWrite(kind="study", title="Test", url="https://example.com")
            )

        assert exc_info.value.status_code == 404

    async def test_delete_source_not_found(self, mock_db, mock_repo):
        """Test deleting non-existent source raises 404."""
        service = SourceService(mock_db)
        service.repo = mock_repo
        mock_repo.get_by_id.return_value = None

        with pytest.raises(HTTPException) as exc_info:
            await service.delete(uuid4())

        assert exc_info.value.status_code == 404


@pytest.mark.asyncio
class TestRelationService:
    """Test RelationService error handling."""

    async def test_get_relation_not_found(self, mock_db, mock_repo):
        """Test getting non-existent relation raises 404."""
        service = RelationService(mock_db)
        service.repo = mock_repo
        mock_repo.get_by_id.return_value = None

        with pytest.raises(HTTPException) as exc_info:
            await service.get(uuid4())

        assert exc_info.value.status_code == 404

    async def test_delete_relation_not_found(self, mock_db, mock_repo):
        """Test deleting non-existent relation raises 404."""
        service = RelationService(mock_db)
        service.repo = mock_repo
        mock_repo.get_by_id.return_value = None

        with pytest.raises(HTTPException) as exc_info:
            await service.delete(uuid4())

        assert exc_info.value.status_code == 404
