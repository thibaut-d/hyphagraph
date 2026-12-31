"""Link a private correction to the answered request it revises."""

import sqlalchemy as sa

from alembic import op

revision = "054_correction_origin"
down_revision = "053_finding_drafts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("finding_drafts") as batch:
        batch.add_column(sa.Column("based_on_request_id", sa.Uuid(), nullable=True))
        batch.create_foreign_key(
            "fk_finding_draft_origin", "finding_requests", ["based_on_request_id"], ["id"]
        )
        batch.create_index("ix_finding_draft_submission", ["request_id"], unique=True)


def downgrade() -> None:
    with op.batch_alter_table("finding_drafts") as batch:
        batch.drop_index("ix_finding_draft_submission")
        batch.drop_constraint("fk_finding_draft_origin", type_="foreignkey")
        batch.drop_column("based_on_request_id")
