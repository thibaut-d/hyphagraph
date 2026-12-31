"""
Models package - imports all models for easy access and to ensure they're registered with SQLAlchemy.
"""

# Alembic imports this package to populate Base.metadata.
from app.models.attribute import Attribute
from app.models.audit_log import AuditLog
from app.models.base import Base
from app.models.bug_report import BugReport

# Register isolated workbench tables with SQLAlchemy and Alembic.
from app.models import workbench as workbench

# Core data models
from app.models.entity import Entity
from app.models.entity_decomposition import EntityDecomposition
from app.models.entity_merge_record import EntityMergeRecord
from app.models.entity_outcome_domain import EntityOutcomeDomain
from app.models.entity_revision import EntityRevision
from app.models.entity_subsumption import EntitySubsumption
from app.models.entity_term import EntityTerm
from app.models.has_publication import HasPublication
from app.models.inference_cache import InferenceCache
from app.models.long_running_job import LongRunningJob
from app.models.refresh_token import RefreshToken
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.models.relation_type import RelationType
from app.models.research_graph import ResearchGraph, ResearchGraphRevision
from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.models.staged_extraction import ExtractionStatus, ExtractionType, StagedExtraction
from app.models.ui_category import UiCategory
from app.models.user import User

__all__ = [
    "Base",
    "User",
    "RefreshToken",
    "ResearchGraph",
    "ResearchGraphRevision",
    "AuditLog",
    "BugReport",
    "LongRunningJob",
    "HasPublication",
    "Entity",
    "EntityMergeRecord",
    "EntitySubsumption",
    "EntityOutcomeDomain",
    "EntityDecomposition",
    "EntityRevision",
    "EntityTerm",
    "UiCategory",
    "Source",
    "SourceRevision",
    "Relation",
    "RelationType",
    "RelationRevision",
    "RelationRoleRevision",
    "Attribute",
    "InferenceCache",
    "StagedExtraction",
    "ExtractionStatus",
    "ExtractionType",
]
