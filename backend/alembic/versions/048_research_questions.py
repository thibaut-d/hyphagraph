"""Owner-only questions, independent of evidence and review grants."""

import sqlalchemy as sa

from alembic import op

revision = "048_research_questions"
down_revision = "046_research_corrections"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "research_questions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "revision_id",
            sa.Uuid(),
            sa.ForeignKey("research_graph_revisions.id"),
            nullable=False,
            index=True,
        ),
        sa.Column("author_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("previous_id", sa.Uuid(), sa.ForeignKey("research_questions.id"), unique=True),
        sa.Column("via", sa.Uuid(), nullable=False),
        sa.Column("text", sa.String(500), nullable=False),
        sa.Column("focus", sa.String(300)),
        sa.Column("evidence", sa.JSON(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("research_questions")
