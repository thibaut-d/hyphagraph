from logging.config import fileConfig
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config

from alembic import context

from app.config import settings
from app.models.base import Base

# Import ALL models so Alembic sees them
# Base tables
from app.models.entity import Entity
from app.models.source import Source
from app.models.relation import Relation
from app.models.user import User

# Revision tables
from app.models.entity_revision import EntityRevision
from app.models.source_revision import SourceRevision
from app.models.relation_revision import RelationRevision

# Supporting tables
from app.models.ui_category import UiCategory
from app.models.entity_term import EntityTerm
from app.models.attribute import Attribute
from app.models.relation_role_revision import RelationRoleRevision
from app.models.inference_cache import InferenceCache
from app.models.refresh_token import RefreshToken
from app.models.audit_log import AuditLog
from app.models.relation_type import RelationType
from app.models.staged_extraction import StagedExtraction
from app.models.bug_report import BugReport
from app.models.entity_merge_record import EntityMergeRecord
from app.models.long_running_job import LongRunningJob
from app.models.has_publication import HasPublication


config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_online() -> None:
    import asyncio

    connectable = async_engine_from_config(
        {
            "sqlalchemy.url": settings.DATABASE_URL,
        },
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    def do_run_migrations(connection: Connection) -> None:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()

    async def run_async_migrations() -> None:
        async with connectable.connect() as connection:
            await connection.run_sync(do_run_migrations)

        await connectable.dispose()

    asyncio.run(run_async_migrations())


run_migrations_online()
