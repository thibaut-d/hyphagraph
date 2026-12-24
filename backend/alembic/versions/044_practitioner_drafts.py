"""Separate private editorial revisions and their decisions from reviewed evidence."""

import sqlalchemy as sa

from alembic import op

revision = "044_practitioner_drafts"
down_revision = "042_research_reviews"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "practitioner_drafts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "clearance_id", sa.Uuid(), sa.ForeignKey("research_decisions.id"), nullable=False
        ),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("author_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("question", sa.String(240), nullable=False),
        sa.Column("scope", sa.String(500), nullable=False),
        sa.Column("wording", sa.String(1200), nullable=False),
        sa.Column("limits", sa.String(900), nullable=False),
        sa.Column("submitted_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("clearance_id", "number", name="uq_practitioner_draft_number"),
    )
    op.create_table(
        "editorial_decisions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "draft_id",
            sa.Uuid(),
            sa.ForeignKey("practitioner_drafts.id"),
            nullable=False,
            unique=True,
        ),
        sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("action", sa.String(20), nullable=False),
        sa.Column("reason", sa.String(2000), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("editorial_decisions")
    op.drop_table("practitioner_drafts")
