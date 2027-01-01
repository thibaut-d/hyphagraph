"""Join the workbench review tables with the published research schema."""

revision = "066_join_workbench_reviews"
down_revision = ("065_join_field_checks", "039_workbench_reviews")
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
