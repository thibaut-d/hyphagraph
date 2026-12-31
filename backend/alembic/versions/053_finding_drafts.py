"""Private, versioned corrections awaiting an explicit handoff."""

import sqlalchemy as sa

from alembic import op

revision = "053_finding_drafts"
down_revision = "052_reuse_events"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "finding_drafts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "author_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("draft_id", sa.Uuid(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("is_current", sa.Boolean(), nullable=False),
        sa.Column("revision_id", sa.Uuid(), nullable=False),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.Column("reason", sa.String(1500), nullable=False),
        sa.Column("proposal", sa.String(1500)),
        sa.Column(
            "request_id", sa.Uuid(), sa.ForeignKey("finding_requests.id", ondelete="SET NULL")
        ),
        sa.UniqueConstraint("draft_id", "number", name="uq_finding_draft_version"),
    )
    op.create_index(
        "uq_current_finding_draft",
        "finding_drafts",
        ["author_id", "revision_id"],
        unique=True,
        postgresql_where=sa.text("is_current = true"),
        sqlite_where=sa.text("is_current = 1"),
    )


def downgrade() -> None:
    op.drop_table("finding_drafts")
