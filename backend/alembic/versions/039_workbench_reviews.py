"""Append a reviewer journal without editing the sealed comparison."""

import sqlalchemy as sa

from alembic import op

revision = "039_workbench_reviews"
down_revision = "038_workbench_policies"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "work_reviews",
        sa.Column("comparison_key", sa.String(), primary_key=True),
        sa.Column("number", sa.Integer(), primary_key=True),
        sa.Column("project_id", sa.Uuid(), sa.ForeignKey("work_projects.id"), nullable=False),
        sa.Column("operation_id", sa.Uuid(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("digest", sa.String(), nullable=False),
        sa.UniqueConstraint("comparison_key", "operation_id"),
        sa.CheckConstraint("number > 0"),
    )
    op.execute(
        "CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON work_reviews FOR EACH ROW EXECUTE FUNCTION work_keep_history()"
    )


def downgrade() -> None:
    op.drop_table("work_reviews")
