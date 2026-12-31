"""Classify user reports and record the exact content they concern.

Additive only: reports received before this revision keep a NULL kind (unclassified).
"""

import sqlalchemy as sa
from alembic import op

revision = "066_feedback_context"
down_revision = "065_join_field_checks"
branch_labels = None
depends_on = None

COLUMNS = {
    "kind": 20,
    "contact_email": 320,
    "language": 8,
    "subject_type": 40,
    "subject_id": 255,
    "subject_version": 255,
    "subject_title": 500,
    "captcha_nonce": 32,
}


def upgrade() -> None:
    for name, length in COLUMNS.items():
        op.add_column("bug_reports", sa.Column(name, sa.String(length), nullable=True))
    op.create_index("ix_bug_reports_kind", "bug_reports", ["kind"])
    op.create_index(
        "uq_bug_reports_captcha_nonce", "bug_reports", ["captcha_nonce"], unique=True
    )


def downgrade() -> None:
    op.drop_index("uq_bug_reports_captcha_nonce", table_name="bug_reports")
    op.drop_index("ix_bug_reports_kind", table_name="bug_reports")
    for name in reversed(COLUMNS):
        op.drop_column("bug_reports", name)
