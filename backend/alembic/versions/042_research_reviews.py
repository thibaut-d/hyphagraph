"""Independent review of one saved research selection."""

import sqlalchemy as sa

from alembic import op

revision = "042_research_reviews"
down_revision = "040_research_graphs"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "research_reviews",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "revision_id",
            sa.Uuid(),
            sa.ForeignKey("research_graph_revisions.id"),
            nullable=False,
            unique=True,
        ),
        sa.Column("reviewer_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("question", sa.String(500), nullable=False),
        sa.Column("context", sa.JSON(), nullable=False),
    )
    op.create_index("ix_research_reviews_reviewer_id", "research_reviews", ["reviewer_id"])
    op.create_table(
        "research_decisions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "review_id",
            sa.Uuid(),
            sa.ForeignKey("research_reviews.id"),
            nullable=False,
            unique=True,
        ),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("action", sa.String(20), nullable=False),
        sa.Column("reason", sa.String(2000), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("research_decisions")
    op.drop_table("research_reviews")
