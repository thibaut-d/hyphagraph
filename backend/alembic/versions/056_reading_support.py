"""Keep the author's supporting location distinct from the original extraction."""

import sqlalchemy as sa

from alembic import op

revision = "056_reading_support"
down_revision = "055_selection_readings"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("selection_readings", sa.Column("support", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("selection_readings", "support")
