"""add the anatomical structure and measurement instrument categories

About 15 % of extracted entities had no display category: mostly anatomical structures
(hippocampus, insula, peroneal nerve) and measurement instruments (PSQI, Tampa scale,
SF-36). Both get an extraction category and a display category.

Revision ID: 031_anatomy_instruments
Revises: 030_drop_inference_cache
Create Date: 2026-12-02 00:00:00.000000
"""

import json

from alembic import op
from sqlalchemy.sql import text

revision = "031_anatomy_instruments"
down_revision = "030_drop_inference_cache"
branch_labels = None
depends_on = None

CATEGORIES = [
    (
        "anatomical_structure",
        {"en": "Anatomical Structure", "fr": "Structure anatomique"},
        "A part of the body: organ, tissue, brain region, nerve, muscle or joint.",
        "hippocampus, insula, dorsal root ganglion, lumbar facet joint",
        "anatomical-structures",
        {"en": "Anatomy", "fr": "Anatomie"},
        {"en": "Organs, tissues, brain regions, nerves"},
    ),
    (
        "measurement_instrument",
        {"en": "Measurement Instrument", "fr": "Instrument de mesure"},
        "A questionnaire, scale, score, test or device used to measure an outcome or to diagnose.",
        "Pittsburgh Sleep Quality Index, Tampa Scale of Kinesiophobia, SF-36, visual analogue scale",
        "measurement-instruments",
        {"en": "Measurement instruments", "fr": "Instruments de mesure"},
        {"en": "Questionnaires, scales, scores, tests"},
    ),
]


def upgrade() -> None:
    conn = op.get_bind()
    next_order = conn.execute(text('SELECT coalesce(max("order"), 0) FROM ui_categories')).scalar()
    for category_id, label, description, examples, ui_slug, ui_labels, ui_description in CATEGORIES:
        conn.execute(
            text(
                "INSERT INTO entity_categories (category_id, label, description, examples, is_active, is_system, usage_count, created_at) "
                "VALUES (:id, CAST(:label AS json), :description, :examples, true, true, 0, now()) "
                "ON CONFLICT (category_id) DO NOTHING"
            ),
            {"id": category_id, "label": json.dumps(label), "description": description, "examples": examples},
        )
        next_order += 1
        conn.execute(
            text(
                'INSERT INTO ui_categories (id, slug, labels, description, "order") '
                "SELECT gen_random_uuid(), CAST(:slug AS varchar), CAST(:labels AS jsonb), CAST(:description AS jsonb), :order "
                "WHERE NOT EXISTS (SELECT 1 FROM ui_categories WHERE slug = CAST(:slug AS varchar))"
            ),
            {"slug": ui_slug, "labels": json.dumps(ui_labels), "description": json.dumps(ui_description), "order": next_order},
        )


def downgrade() -> None:
    conn = op.get_bind()
    for category_id, *_, ui_slug, _, _ in CATEGORIES:
        conn.execute(text("UPDATE entity_revisions SET ui_category_id = NULL WHERE ui_category_id IN (SELECT id FROM ui_categories WHERE slug = :slug)"), {"slug": ui_slug})
        conn.execute(text("DELETE FROM ui_categories WHERE slug = :slug"), {"slug": ui_slug})
        conn.execute(text("DELETE FROM entity_categories WHERE category_id = :id"), {"id": category_id})
