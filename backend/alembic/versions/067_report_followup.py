"""Follow up user reports: a handling status and a private note.

Reports already closed become "fixed", the only closed state that existed.
"""

import sqlalchemy as sa
from alembic import op

revision = "067_report_followup"
down_revision = "066_feedback_context"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "bug_reports",
        sa.Column("status", sa.String(20), nullable=False, server_default="new"),
    )
    op.add_column("bug_reports", sa.Column("internal_note", sa.Text(), nullable=True))
    op.execute("UPDATE bug_reports SET status = 'fixed' WHERE resolved")
    op.create_index("ix_bug_reports_status", "bug_reports", ["status"])


def downgrade() -> None:
    op.drop_index("ix_bug_reports_status", table_name="bug_reports")
    op.drop_column("bug_reports", "internal_note")
    op.drop_column("bug_reports", "status")
