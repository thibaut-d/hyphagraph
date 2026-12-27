"""Opt-in publication and independent review of indexed HAS drafts."""

import sqlalchemy as sa

from alembic import op

revision = "062_has_publications"
down_revision = "061_selection_editions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "has_publications",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "run_id",
            sa.Uuid(),
            sa.ForeignKey("long_running_jobs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("publisher_id", sa.Uuid(), nullable=False, index=True),
        sa.Column("entry", sa.String(16), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("content_sha256", sa.String(64), nullable=False),
        sa.Column("reviewer_id", sa.Uuid(), index=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True)),
        sa.Column("verified_by", sa.Uuid()),
        sa.Column("verified_at", sa.DateTime(timezone=True)),
        sa.Column("reference", sa.String(240)),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
        sa.Column("validated_at", sa.DateTime(timezone=True)),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("revoked_by", sa.Uuid()),
        sa.Column("revocation_reason", sa.String(500)),
        sa.Column("withdrawn_at", sa.DateTime(timezone=True)),
        sa.Column("withdrawn_by", sa.Uuid()),
        sa.Column("correction", sa.String(500)),
    )
    op.create_index(
        "uq_has_active_run",
        "has_publications",
        ["run_id"],
        unique=True,
        postgresql_where=sa.text("withdrawn_at IS NULL"),
        sqlite_where=sa.text("withdrawn_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_table("has_publications")
