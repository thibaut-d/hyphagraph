"""Record whether a report was prepared with an AI assistant. Older ones were not."""

import sqlalchemy as sa

from alembic import op

revision = "068_report_origin"
down_revision = "067_report_followup"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "bug_reports",
        sa.Column("origin", sa.String(20), nullable=False, server_default="reader"),
    )


def downgrade() -> None:
    op.drop_column("bug_reports", "origin")
