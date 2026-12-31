"""Independent, per-statement reuse decisions."""

import sqlalchemy as sa

from alembic import op

revision = "052_reuse_events"
down_revision = "050_finding_requests"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "reuse_events",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("review_id", sa.Uuid(), sa.ForeignKey("research_reviews.id"), nullable=False),
        sa.Column("relation_id", sa.Uuid(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("action", sa.String(12), nullable=False),
        sa.Column("reason", sa.String(1000), nullable=False),
        sa.Column("meaning", sa.JSON()),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.UniqueConstraint("review_id", "relation_id", "number", name="uq_reuse_sequence"),
    )


def downgrade() -> None:
    op.drop_table("reuse_events")
