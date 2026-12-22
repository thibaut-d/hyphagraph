"""Isolate documentary workbench runs and seals from the active knowledge graph."""

from typing import Any

import sqlalchemy as sa

from alembic import op

revision = "036_workbench_projects"
down_revision = "035_entity_outcome_domains"
branch_labels = None
depends_on = None

_IMMUTABLE = ("work_projects", "work_editions", "work_revisions", "work_freezes", "work_events")


def _provenance() -> list[sa.Column[Any]]:
    return [
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    ]


def _arm() -> list[sa.Column[Any]]:
    return [
        sa.Column("project_id", sa.Uuid(), sa.ForeignKey("work_projects.id"), primary_key=True),
        sa.Column("arm", sa.String(), primary_key=True),
    ]


def _edition() -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint(
        ["project_id", "arm", "number"],
        ["work_editions.project_id", "work_editions.arm", "work_editions.number"],
    )


def upgrade() -> None:
    op.create_table(
        "work_projects",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("manifest", sa.JSON(), nullable=False),
        sa.Column("digest", sa.String(), nullable=False),
        *_provenance(),
    )
    op.create_table(
        "work_members",
        sa.Column("project_id", sa.Uuid(), sa.ForeignKey("work_projects.id"), primary_key=True),
        sa.Column(
            "user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
        ),
        sa.Column("role", sa.String(), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("role IN ('coordinator','author','worker','reviewer','reference')"),
    )
    op.create_table(
        "work_editions",
        *_arm(),
        sa.Column("number", sa.Integer(), primary_key=True),
        sa.Column("external_id", sa.String(), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("digest", sa.String(), nullable=False),
        *_provenance(),
        sa.CheckConstraint("arm IN ('H0','A0','R')"),
        sa.CheckConstraint("number > 0"),
        sa.UniqueConstraint("project_id", "arm", "external_id"),
    )
    op.create_table(
        "work_revisions",
        *_arm(),
        sa.Column("revision_id", sa.String(), primary_key=True),
        sa.Column("assertion_id", sa.String(), nullable=False),
        sa.Column("parent_id", sa.String()),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("digest", sa.String(), nullable=False),
        _edition(),
        sa.ForeignKeyConstraint(
            ["project_id", "arm", "parent_id"],
            ["work_revisions.project_id", "work_revisions.arm", "work_revisions.revision_id"],
        ),
    )
    op.create_index(
        "ix_work_lineage", "work_revisions", ["project_id", "arm", "assertion_id", "number"]
    )
    op.create_table(
        "work_freezes",
        *_arm(),
        sa.Column("snapshot_id", sa.Uuid(), unique=True, nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("digest", sa.String(), nullable=False),
        *_provenance(),
        _edition(),
    )
    op.create_table(
        "work_events",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("project_id", sa.Uuid(), sa.ForeignKey("work_projects.id"), nullable=False),
        sa.Column("action", sa.String(), nullable=False),
        sa.Column("allowed", sa.Boolean(), nullable=False),
        sa.Column("subject_id", sa.Uuid()),
        *_provenance(),
    )
    op.create_index("ix_work_events_project", "work_events", ["project_id", "action"])

    # Permit the users FK to clear provenance on account deletion, keeping recorded content intact.
    op.execute("""
        CREATE FUNCTION work_keep_history() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF TG_OP = 'UPDATE' AND pg_trigger_depth() > 1
               AND (to_jsonb(NEW)->>'actor_id') IS NULL
               AND to_jsonb(NEW) - 'actor_id' = to_jsonb(OLD) - 'actor_id'
            THEN RETURN NEW;
            END IF;
            RAISE EXCEPTION 'immutable workbench history';
        END $$;
    """)
    for name in _IMMUTABLE:
        op.execute(
            f"CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON {name} "
            "FOR EACH ROW EXECUTE FUNCTION work_keep_history()"
        )


def downgrade() -> None:
    for name in reversed(_IMMUTABLE[1:]):
        op.drop_table(name)
    op.drop_table("work_members")
    op.drop_table("work_projects")
    op.execute("DROP FUNCTION work_keep_history()")
