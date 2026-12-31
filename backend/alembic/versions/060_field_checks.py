"""Keep the original evidence check and card assessment with graph clearance."""

import sqlalchemy as sa

from alembic import op

revision = "060_field_checks"
down_revision = "059_graph_fields"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("research_decisions", sa.Column("field_check", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("research_decisions", "field_check")
