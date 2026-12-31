"""Remember the source editions selected before the first review."""

import sqlalchemy as sa

from alembic import op

revision = "057_selection_sources"
down_revision = "056_reading_support"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "research_graph_revisions", sa.Column("source_versions", sa.JSON(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("research_graph_revisions", "source_versions")
