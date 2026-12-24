"""Join the pilot history and practitioner wording revisions."""

revision = "045_merge_practitioner_drafts"
down_revision = ("043_merge_research_reviews", "044_practitioner_drafts")
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
