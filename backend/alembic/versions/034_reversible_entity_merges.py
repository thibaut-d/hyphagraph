"""entity_merge_records: keep what is needed to undo a merge

Unattended synonym merges after each ingestion batch (TODO.md, "Synonym resolution of
new entities") must be reversible like graph-consolidation splits. Older merge records
have none of these columns filled and cannot be undone.

Revision ID: 034_reversible_entity_merges
Revises: 033_entity_decompositions
Create Date: 2026-12-03 00:00:00.000000
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "034_reversible_entity_merges"
down_revision = "033_entity_decompositions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("entity_merge_records", sa.Column("source_revision_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("entity_merge_records", sa.Column("moved_role_ids", sa.JSON(), nullable=True))
    op.add_column("entity_merge_records", sa.Column("removed_roles", sa.JSON(), nullable=True))
    op.add_column("entity_merge_records", sa.Column("added_term_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("entity_merge_records", sa.Column("links_before", sa.JSON(), nullable=True))
    op.add_column("entity_merge_records", sa.Column("run_label", sa.String(), nullable=True))
    op.add_column("entity_merge_records", sa.Column("reason", sa.Text(), nullable=True))
    op.add_column("entity_merge_records", sa.Column("undone_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("entity_merge_records", sa.Column("undone_by_user_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("entity_merge_records", sa.Column("undo_note", sa.Text(), nullable=True))
    op.create_foreign_key(
        "fk_entity_merge_records_undone_by_user_id", "entity_merge_records", "users",
        ["undone_by_user_id"], ["id"], ondelete="SET NULL",
    )
    op.create_index("ix_entity_merge_records_run_label", "entity_merge_records", ["run_label"])


def downgrade() -> None:
    op.drop_index("ix_entity_merge_records_run_label", table_name="entity_merge_records")
    op.drop_constraint("fk_entity_merge_records_undone_by_user_id", "entity_merge_records", type_="foreignkey")
    for column in (
        "undo_note", "undone_by_user_id", "undone_at", "reason", "run_label",
        "links_before", "added_term_id", "removed_roles", "moved_role_ids", "source_revision_id",
    ):
        op.drop_column("entity_merge_records", column)
