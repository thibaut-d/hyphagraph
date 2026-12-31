"""Link a returned review to an immutable private interpretation."""

import sqlalchemy as sa

from alembic import op

revision = "046_research_corrections"
down_revision = "044_practitioner_drafts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "research_corrections",
        sa.Column("review_id", sa.Uuid(), sa.ForeignKey("research_reviews.id"), primary_key=True),
        sa.Column(
            "parent_id",
            sa.Uuid(),
            sa.ForeignKey("research_reviews.id"),
            nullable=False,
            unique=True,
        ),
        sa.Column("items", sa.JSON(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("research_corrections")
