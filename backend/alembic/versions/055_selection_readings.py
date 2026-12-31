"""Link selected proposals to their requests and card citations to the selected relations."""

import sqlalchemy as sa

from alembic import op

revision = "055_selection_readings"
down_revision = "054_correction_origin"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "selection_readings",
        sa.Column(
            "revision_id", sa.Uuid(), sa.ForeignKey("research_graph_revisions.id"), primary_key=True
        ),
        sa.Column("relation_id", sa.Uuid(), primary_key=True),
        sa.Column("request_id", sa.Uuid(), sa.ForeignKey("finding_requests.id"), nullable=False),
    )
    op.add_column("practitioner_drafts", sa.Column("citations", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("practitioner_drafts", "citations")
    op.drop_table("selection_readings")
