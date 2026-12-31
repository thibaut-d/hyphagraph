"""Evidence of a reviewer's expertise for an immutable submitted text."""

import sqlalchemy as sa

from alembic import op

revision = "058_reviewer_checks"
down_revision = "057_merge_drafts_publications"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "reviewer_checks",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("draft_id", sa.Uuid(), sa.ForeignKey("practitioner_drafts.id"), nullable=False),
        sa.Column("topic_id", sa.Uuid(), nullable=False),
        sa.Column("reviewer_id", sa.Uuid(), nullable=False, index=True),
        sa.Column("verified_by", sa.Uuid(), nullable=False),
        sa.Column("reference", sa.String(240), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("decision_id", sa.Uuid(), sa.ForeignKey("editorial_decisions.id"), unique=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("revoked_by", sa.Uuid()),
        sa.Column("revocation_reason", sa.String(500)),
    )
    op.create_index(
        "uq_review_check_open",
        "reviewer_checks",
        ["draft_id"],
        unique=True,
        postgresql_where=sa.text("revoked_at IS NULL"),
        sqlite_where=sa.text("revoked_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_table("reviewer_checks")
