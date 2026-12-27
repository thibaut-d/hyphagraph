"""Store qualified field edits on immutable working graph revisions."""

import sqlalchemy as sa

from alembic import op

revision = "059_graph_fields"
down_revision = "058_evidence_opinions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("research_graph_revisions", sa.Column("field_edits", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("research_graph_revisions", "field_edits")
