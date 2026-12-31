"""Join private graph field edits and the HAS publication journal."""

revision = "064_fields_has"
down_revision = ("063_has_publications", "059_graph_fields")
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
