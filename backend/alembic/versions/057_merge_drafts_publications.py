"""Join private correction drafts and revision-specific physician publications."""

revision = "057_merge_drafts_publications"
down_revision = ("053_finding_drafts", "056_physician_publications")
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
