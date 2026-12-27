"""Publish a specific physician card without promoting old editorial decisions."""

import sqlalchemy as sa

from alembic import op

revision = "056_physician_publications"
down_revision = "054_physician_runs"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "editorial_decisions",
        sa.Column("human_confirmed", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_table(
        "physician_publications",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "clearance_id", sa.Uuid(), sa.ForeignKey("research_decisions.id"), nullable=False
        ),
        sa.Column("draft_id", sa.Uuid(), sa.ForeignKey("practitioner_drafts.id"), nullable=False),
        sa.Column("entry", sa.String(16), nullable=False),
        sa.Column("publisher_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("withdrawn_at", sa.DateTime(timezone=True)),
        sa.Column("withdrawn_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
    )
    op.create_index(
        "uq_physician_current",
        "physician_publications",
        ["clearance_id"],
        unique=True,
        postgresql_where=sa.text("withdrawn_at IS NULL"),
        sqlite_where=sa.text("withdrawn_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_table("physician_publications")
    op.drop_column("editorial_decisions", "human_confirmed")
