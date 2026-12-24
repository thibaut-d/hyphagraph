"""Private working selections and immutable revision contents."""

import sqlalchemy as sa

from alembic import op

revision = "040_research_graphs"
down_revision = "035_entity_outcome_domains"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "research_graphs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("owner_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("entity_id", sa.Uuid(), sa.ForeignKey("entities.id", ondelete="SET NULL")),
        sa.Column("name", sa.String(120), nullable=False),
    )
    op.create_index("ix_research_graphs_owner_topic", "research_graphs", ["owner_id", "entity_id"])
    op.create_table(
        "research_graph_revisions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("graph_id", sa.Uuid(), sa.ForeignKey("research_graphs.id"), nullable=False),
        sa.Column("created_by_user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("based_on", sa.Integer()),
        sa.Column("is_current", sa.Boolean(), nullable=False),
        sa.Column("pins", sa.JSON(), nullable=False),
        sa.UniqueConstraint("graph_id", "number", name="uq_research_graph_version"),
    )
    op.create_index(
        "ix_research_graph_current",
        "research_graph_revisions",
        ["graph_id"],
        unique=True,
        postgresql_where=sa.text("is_current = true"),
        sqlite_where=sa.text("is_current = 1"),
    )


def downgrade() -> None:
    op.drop_table("research_graph_revisions")
    op.drop_table("research_graphs")
