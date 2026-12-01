"""restore calculated_trust_level lost when a document was attached to a source

Attaching a document created a new source revision that did not copy
calculated_trust_level, so every PubMed-imported source lost the trust level
computed at import. Copy it back from the latest earlier revision that has it.
Only fills empty values; safe to run more than once.

Revision ID: 029_restore_trust_level
Revises: 028_refresh_token_replaced_by
Create Date: 2026-12-01 00:00:00.000000
"""

from alembic import op


revision = "029_restore_trust_level"
down_revision = "028_refresh_token_replaced_by"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE source_revisions AS cur
        SET calculated_trust_level = prev.calculated_trust_level
        FROM (
            SELECT DISTINCT ON (source_id) source_id, calculated_trust_level
            FROM source_revisions
            WHERE NOT is_current AND calculated_trust_level IS NOT NULL
            ORDER BY source_id, created_at DESC
        ) AS prev
        WHERE cur.source_id = prev.source_id
          AND cur.is_current
          AND cur.calculated_trust_level IS NULL
        """
    )


def downgrade() -> None:
    # Data repair only: the restored values are correct, nothing to undo.
    pass
