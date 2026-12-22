"""Append-only reservations, raw extraction responses and reconciled charges."""

import sqlalchemy as sa

from alembic import op

revision = "037_workbench_extraction"
down_revision = "036_workbench_projects"
branch_labels = None
depends_on = None

_TABLES = ("work_attempts", "work_receipts", "work_charges")


def upgrade() -> None:
    op.create_table(
        "work_attempts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("project_id", sa.Uuid(), sa.ForeignKey("work_projects.id"), nullable=False),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("request_key", sa.String(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("retry_reason", sa.String()),
        sa.Column("request", sa.JSON(), nullable=False),
        sa.Column("reserved_nano", sa.BigInteger(), nullable=False),
        sa.UniqueConstraint("project_id", "request_key", "number"),
        sa.CheckConstraint("number > 0 AND reserved_nano >= 0"),
    )
    op.create_table(
        "work_receipts",
        sa.Column("attempt_id", sa.Uuid(), sa.ForeignKey("work_attempts.id"), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("raw", sa.LargeBinary()),
        sa.Column("result", sa.JSON(), nullable=False),
        sa.Column("reported", sa.JSON()),
    )
    op.create_table(
        "work_charges",
        sa.Column(
            "attempt_id", sa.Uuid(), sa.ForeignKey("work_receipts.attempt_id"), primary_key=True
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("cost_nano", sa.BigInteger(), nullable=False),
        sa.Column("usage", sa.JSON(), nullable=False),
        sa.Column("reference", sa.String(), nullable=False),
        sa.CheckConstraint("cost_nano >= 0"),
    )
    for table in _TABLES:
        op.execute(
            f"CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON {table} "
            "FOR EACH ROW EXECUTE FUNCTION work_keep_history()"
        )


def downgrade() -> None:
    for table in reversed(_TABLES):
        op.drop_table(table)
