"""add entity_subsumptions: "child is a kind of parent" links between entities

Compound entities that name an established subtype ("chronic-low-back-pain") stay
entities and are linked to their parent ("low-back-pain") so readings can add up
subtypes with a per-subtype breakdown (TODO-graph-consolidation.md, phase 1).
Links are deactivated, never deleted.

Revision ID: 032_entity_subsumptions
Revises: 031_anatomy_instruments
Create Date: 2026-12-03 00:00:00.000000
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "032_entity_subsumptions"
down_revision = "031_anatomy_instruments"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "entity_subsumptions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("child_entity_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("parent_entity_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("origin", sa.String(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("created_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("deactivated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deactivated_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("deactivation_reason", sa.Text(), nullable=True),
        sa.CheckConstraint("child_entity_id <> parent_entity_id", name="ck_entity_subsumptions_not_self"),
        sa.ForeignKeyConstraint(["child_entity_id"], ["entities.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["parent_entity_id"], ["entities.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["deactivated_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "uq_entity_subsumptions_active_pair",
        "entity_subsumptions",
        ["child_entity_id", "parent_entity_id"],
        unique=True,
        postgresql_where=sa.text("is_active"),
    )
    op.create_index("ix_entity_subsumptions_child", "entity_subsumptions", ["child_entity_id"])
    op.create_index("ix_entity_subsumptions_parent", "entity_subsumptions", ["parent_entity_id"])


def downgrade() -> None:
    op.drop_index("ix_entity_subsumptions_parent", table_name="entity_subsumptions")
    op.drop_index("ix_entity_subsumptions_child", table_name="entity_subsumptions")
    op.drop_index("uq_entity_subsumptions_active_pair", table_name="entity_subsumptions")
    op.drop_table("entity_subsumptions")
