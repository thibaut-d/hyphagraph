"""Separate advisory comparison notes from graph or editorial clearance."""

import sqlalchemy as sa

from alembic import op

revision = "058_evidence_opinions"
down_revision = "057_selection_sources"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "evidence_opinions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "review_id", sa.Uuid(), sa.ForeignKey("research_reviews.id"), nullable=False, index=True
        ),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("boundary", sa.JSON(), nullable=False),
        sa.Column("token", sa.String(64), nullable=False, unique=True),
        sa.Column("graph", sa.String(16), nullable=False),
        sa.Column("card", sa.String(16)),
        sa.Column("reason", sa.String(1200), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("evidence_opinions")
