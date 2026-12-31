"""Private AI proposals on saved graph revisions."""

import sqlalchemy as sa

from alembic import op

revision = "054_physician_runs"
down_revision = "052_reuse_events"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "physician_runs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "revision_id",
            sa.Uuid(),
            sa.ForeignKey("research_graph_revisions.id"),
            nullable=False,
            index=True,
        ),
        sa.Column("author_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("question", sa.String(240), nullable=False),
        sa.Column("model", sa.String(200), nullable=False),
        sa.Column("prompt_sha256", sa.String(64), nullable=False),
        sa.Column("context", sa.JSON(), nullable=False),
        sa.Column("original", sa.String(), nullable=False),
        sa.Column("proposal", sa.JSON(), nullable=True),
    )
    with op.batch_alter_table("practitioner_drafts") as batch:
        batch.add_column(sa.Column("ai_run_id", sa.Uuid(), nullable=True))
        batch.create_foreign_key("fk_practitioner_run", "physician_runs", ["ai_run_id"], ["id"])


def downgrade() -> None:
    with op.batch_alter_table("practitioner_drafts") as batch:
        batch.drop_constraint("fk_practitioner_run", type_="foreignkey")
        batch.drop_column("ai_run_id")
    op.drop_table("physician_runs")
