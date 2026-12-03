"""add entity_decompositions: reversible split of compound entities

A compound entity ("abdominal-pain") is split into its head (pain) plus a subgroup
qualifier on its relations; the record keeps what is needed to undo it exactly
(TODO-graph-consolidation.md, phase 2).

Revision ID: 033_entity_decompositions
Revises: 032_entity_subsumptions
Create Date: 2026-12-03 00:00:00.000000
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "033_entity_decompositions"
down_revision = "032_entity_subsumptions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "entity_decompositions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_entity_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("target_entity_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_slug", sa.String(), nullable=False),
        sa.Column("target_slug", sa.String(), nullable=False),
        sa.Column("source_revision_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("qualifier_key", sa.String(), nullable=False),
        sa.Column("qualifier_value", sa.String(), nullable=False),
        sa.Column("moved_roles", sa.JSON(), nullable=False),
        sa.Column("links_before", sa.JSON(), nullable=False),
        sa.Column("run_label", sa.String(), nullable=True),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("created_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("undone_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("undone_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("undo_note", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["source_entity_id"], ["entities.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["target_entity_id"], ["entities.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["undone_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_entity_decompositions_source_entity_id", "entity_decompositions", ["source_entity_id"])
    op.create_index("ix_entity_decompositions_target_entity_id", "entity_decompositions", ["target_entity_id"])
    op.create_index("ix_entity_decompositions_run_label", "entity_decompositions", ["run_label"])


def downgrade() -> None:
    op.drop_index("ix_entity_decompositions_run_label", table_name="entity_decompositions")
    op.drop_index("ix_entity_decompositions_target_entity_id", table_name="entity_decompositions")
    op.drop_index("ix_entity_decompositions_source_entity_id", table_name="entity_decompositions")
    op.drop_table("entity_decompositions")
