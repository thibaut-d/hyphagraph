"""Private, independent requests for a single finding."""

import sqlalchemy as sa

from alembic import op

revision = "050_finding_requests"
down_revision = "048_research_questions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "finding_requests",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "author_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), index=True
        ),
        sa.Column(
            "reviewer_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), index=True
        ),
        sa.Column("revision_id", sa.Uuid(), nullable=False),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.Column("reason", sa.String(1500), nullable=False),
        sa.Column("proposal", sa.String(1500)),
        sa.Column("response", sa.String(1500)),
        sa.Column("answered_at", sa.DateTime(timezone=True)),
    )
    op.create_index(
        "uq_open_finding_request",
        "finding_requests",
        ["author_id", "revision_id"],
        unique=True,
        postgresql_where=sa.text("answered_at IS NULL"),
        sqlite_where=sa.text("answered_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_table("finding_requests")
