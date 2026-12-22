"""Append immutable policy inputs to frozen workbench snapshots."""

import sqlalchemy as sa

from alembic import op

revision = "038_workbench_policies"
down_revision = "037_workbench_extraction"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "work_policies",
        sa.Column(
            "snapshot_id", sa.Uuid(), sa.ForeignKey("work_freezes.snapshot_id"), primary_key=True
        ),
        sa.Column("number", sa.Integer(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("digest", sa.String(), nullable=False),
        sa.CheckConstraint("number > 0"),
    )
    op.execute(
        "CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON work_policies "
        "FOR EACH ROW EXECUTE FUNCTION work_keep_history()"
    )


def downgrade() -> None:
    op.drop_table("work_policies")
