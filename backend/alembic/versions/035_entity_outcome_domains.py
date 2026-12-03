"""add entity_outcome_domains: outcome entities linked to the outcome domain grid

Entities used as outcomes are linked to a domain of backend/data/outcome_domains.json
(OMERACT fibromyalgia / IMMPACT chronic pain) as aspect, instrument or composite
("covers"), so treatment findings can be read by domain (TODO-outcome-domains.md, DOM-1).
Links are deactivated, never deleted.

Revision ID: 035_entity_outcome_domains
Revises: 034_reversible_entity_merges
Create Date: 2026-12-03 00:00:00.000000
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "035_entity_outcome_domains"
down_revision = "034_reversible_entity_merges"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "entity_outcome_domains",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("entity_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("domain_key", sa.String(), nullable=False),
        sa.Column("link_type", sa.String(), nullable=False),
        sa.Column("origin", sa.String(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("run_label", sa.String(), nullable=True),
        sa.Column("created_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("deactivated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deactivated_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("deactivation_reason", sa.Text(), nullable=True),
        sa.CheckConstraint("link_type IN ('aspect', 'instrument', 'covers')", name="ck_entity_outcome_domains_link"),
        sa.ForeignKeyConstraint(["entity_id"], ["entities.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["deactivated_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "uq_entity_outcome_domains_active", "entity_outcome_domains", ["entity_id", "domain_key"],
        unique=True, postgresql_where=sa.text("is_active"),
    )
    op.create_index("ix_entity_outcome_domains_entity", "entity_outcome_domains", ["entity_id"])
    op.create_index("ix_entity_outcome_domains_run_label", "entity_outcome_domains", ["run_label"])


def downgrade() -> None:
    op.drop_index("ix_entity_outcome_domains_run_label", table_name="entity_outcome_domains")
    op.drop_index("ix_entity_outcome_domains_entity", table_name="entity_outcome_domains")
    op.drop_index("uq_entity_outcome_domains_active", table_name="entity_outcome_domains")
    op.drop_table("entity_outcome_domains")
