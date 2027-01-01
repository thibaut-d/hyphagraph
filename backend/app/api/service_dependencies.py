"""
FastAPI dependency providers for all application services.

Each factory function accepts a database session via Depends(get_db) and returns
a fully-constructed service instance. Routes should declare dependencies using
these providers rather than instantiating services directly.

Boundary rule: service construction logic lives here; route handlers stay thin.
"""
from fastapi import Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_active_superuser
from app.llm.client import is_llm_available
from app.models.user import User
from app.services.agent.service import AgentService
from app.services.admin_service import AdminService
from app.services.document_service import DocumentService
from app.services.entity_service import EntityService
from app.services.entity_term_service import EntityTermService
from app.services.export_service import ExportService
from app.services.extraction_review_service import ExtractionReviewService
from app.services.extraction_service import ExtractionService
from app.services.import_service import ImportService
from app.services.metadata_extractors import MetadataExtractorFactory
from app.services.relation_service import RelationService
from app.services.relation_type_service import RelationTypeService
from app.services.reviewer_checks import ReviewerChecks
from app.services.search_service import SearchService
from app.services.source_service import SourceService
from app.services.typedb_export_service import TypeDBExportService
from app.services.watch_service import WatchService
from app.utils.errors import LLMServiceUnavailableException


def get_reviewer_checks(
    response: Response,
    admin: User = Depends(get_current_active_superuser),
    db: AsyncSession = Depends(get_db),
) -> ReviewerChecks:
    response.headers["Cache-Control"] = "private, no-store"
    return ReviewerChecks(db, admin)


def get_admin_service(db: AsyncSession = Depends(get_db)) -> AdminService:
    """Return an AdminService bound to the current request's database session."""
    return AdminService(db)


def get_entity_service(db: AsyncSession = Depends(get_db)) -> EntityService:
    """Return an EntityService bound to the current request's database session."""
    return EntityService(db)


def get_entity_term_service(db: AsyncSession = Depends(get_db)) -> EntityTermService:
    """Return an EntityTermService bound to the current request's database session."""
    return EntityTermService(db)


def get_source_service(db: AsyncSession = Depends(get_db)) -> SourceService:
    """Return a SourceService bound to the current request's database session."""
    return SourceService(db)


def get_import_service(db: AsyncSession = Depends(get_db)) -> ImportService:
    """Return an ImportService bound to the current request's database session."""
    return ImportService(db)


def get_export_service(db: AsyncSession = Depends(get_db)) -> ExportService:
    """Return an ExportService bound to the current request's database session."""
    return ExportService(db)


def get_search_service(db: AsyncSession = Depends(get_db)) -> SearchService:
    """Return a SearchService bound to the current request's database session."""
    return SearchService(db)


def get_typedb_export_service(db: AsyncSession = Depends(get_db)) -> TypeDBExportService:
    """Return a TypeDBExportService bound to the current request's database session."""
    return TypeDBExportService(db)


def get_relation_service(db: AsyncSession = Depends(get_db)) -> RelationService:
    """Return a RelationService bound to the current request's database session."""
    return RelationService(db)


def get_relation_type_service(db: AsyncSession = Depends(get_db)) -> RelationTypeService:
    """Return a RelationTypeService bound to the current request's database session."""
    return RelationTypeService(db)


def get_extraction_review_service(
    db: AsyncSession = Depends(get_db),
) -> ExtractionReviewService:
    """Return an ExtractionReviewService bound to the current request's database session."""
    return ExtractionReviewService(db)


# --- Stateless factories (no DB session) ------------------------------------
# These two services hold no per-request state and need no database session.
# They are listed here alongside DB-bound factories for discoverability, but
# callers may also instantiate them directly without going through Depends().

def get_document_service() -> DocumentService:
    # Stateless utility: routes can construct a fresh instance because it does
    # not capture request or database state.
    """Return a stateless DocumentService (no database session required)."""
    return DocumentService()


def get_metadata_extractor_factory() -> MetadataExtractorFactory:
    # Stateless factory: this dependency exposes constructor wiring only, unlike
    # the database-bound providers above.
    """Return a stateless MetadataExtractorFactory (no database session required)."""
    return MetadataExtractorFactory()


async def get_extraction_service(db: AsyncSession = Depends(get_db)) -> ExtractionService:
    """
    Get extraction service instance with database session.

    Raises:
        LLMServiceUnavailableException: If LLM is not configured.
    """
    if not is_llm_available():
        raise LLMServiceUnavailableException(
            details="LLM service is not configured. Please set ANTHROPIC_API_KEY or OPENAI_API_KEY."
        )
    return ExtractionService(db=db)


def get_watch_service(db: AsyncSession = Depends(get_db)) -> WatchService:
    """Return a WatchService bound to the current request's database session."""
    return WatchService(db)


def get_agent_service(db: AsyncSession = Depends(get_db)) -> AgentService:
    """Return an AgentService bound to the current request's database session."""
    return AgentService(db)
