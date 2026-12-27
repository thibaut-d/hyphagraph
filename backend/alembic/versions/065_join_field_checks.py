"""Join private source checks with the combined HAS and field-edit schema."""

revision = "065_join_field_checks"
down_revision = ("064_fields_has", "060_field_checks")
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
