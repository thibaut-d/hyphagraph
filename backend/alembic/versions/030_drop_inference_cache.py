"""drop the per-role inference cache and its "system" source

Inferences are computed per claim, on the fly (app/services/inference/claims.py).
The computed_relations cache stored per-role scores as fake relations of a
"HyphaGraph Inference Engine" system source; it was never populated in
production and that source showed up among the real sources. Drop the table,
and delete the system source only when nothing references it.

Revision ID: 030_drop_inference_cache
Revises: 029_restore_trust_level
Create Date: 2026-12-01 00:00:00.000000
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql
from sqlalchemy.sql import text

revision = "030_drop_inference_cache"
down_revision = "029_restore_trust_level"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_table("computed_relations")
    op.execute(
        """
        WITH system_sources AS (
            SELECT DISTINCT sr.source_id
            FROM source_revisions sr
            WHERE sr.kind = 'system' AND sr.title = 'HyphaGraph Inference Engine'
              AND NOT EXISTS (SELECT 1 FROM relations r WHERE r.source_id = sr.source_id)
              AND NOT EXISTS (SELECT 1 FROM staged_extractions s WHERE s.source_id = sr.source_id)
              AND NOT EXISTS (SELECT 1 FROM long_running_jobs j WHERE j.source_id = sr.source_id)
        )
        DELETE FROM sources WHERE id IN (SELECT source_id FROM system_sources)
        """
    )


def downgrade() -> None:
    # Recreate the (empty) cache table; the system source is not recreated.
    op.create_table(
        "computed_relations",
        sa.Column("relation_id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("scope_hash", sa.String(), nullable=False),
        sa.Column("model_version", sa.String(), nullable=False),
        sa.Column("uncertainty", sa.Float(), nullable=False),
        sa.Column("computed_at", sa.DateTime(timezone=True), nullable=False, server_default=text("now()")),
        sa.ForeignKeyConstraint(["relation_id"], ["relations.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_computed_relations_scope_hash", "computed_relations", ["scope_hash"])
    op.create_check_constraint(
        "ck_computed_relations_uncertainty",
        "computed_relations",
        "uncertainty >= 0 AND uncertainty <= 1",
    )
