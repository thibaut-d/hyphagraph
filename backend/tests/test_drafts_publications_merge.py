"""Exercise the actual Alembic graph on both sides of the December merge."""

from pathlib import Path

import pytest
import sqlalchemy as sa
from alembic.config import Config
from alembic.script import ScriptDirectory

from alembic import command
from app.config import settings

BASE = "052_reuse_events"
DRAFTS = "053_finding_drafts"
PUBLICATIONS = "056_physician_publications"
JOIN = "057_merge_drafts_publications"
CHECKS = "058_reviewer_checks"
CORRECTIONS = "054_correction_origin"
COMBINED = "059_checks_corrections"
READINGS = "055_selection_readings"
SUPPORT = "056_reading_support"
REVIEWED = "060_readings_checks"
SOURCES = "057_selection_sources"
EDITIONS = "061_selection_editions"
OPINIONS = "058_evidence_opinions"
JOURNAL = "062_review_opinions"
HAS = "063_has_publications"
FIELDS = "059_graph_fields"
COMBINED_HAS = "064_fields_has"
FIELD_CHECKS = "060_field_checks"
INTEGRATED = "065_join_field_checks"


@pytest.mark.parametrize(
    "start",
    [
        BASE,
        DRAFTS,
        PUBLICATIONS,
        CHECKS,
        CORRECTIONS,
        READINGS,
        SUPPORT,
        COMBINED,
        REVIEWED,
        SOURCES,
        EDITIONS,
        OPINIONS,
        JOURNAL,
        HAS,
        FIELDS,
        COMBINED_HAS,
        FIELD_CHECKS,
    ],
)
def test_merge_keeps_existing_revisions(
    start: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    database = (tmp_path / "merge.sqlite").as_posix()
    monkeypatch.setattr(settings, "DATABASE_URL", f"sqlite+aiosqlite:///{database}")
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parents[1] / "alembic"))
    scripts = ScriptDirectory.from_config(config)
    # A single head, built on both joins (get_current_head fails on several heads).
    lineage = {step.revision for step in scripts.walk_revisions(head=scripts.get_current_head())}
    assert {JOIN, INTEGRATED} <= lineage

    # Only the existing tables referenced by the two branches are needed.
    engine = sa.create_engine(f"sqlite:///{database}", poolclass=sa.pool.NullPool)
    with engine.begin() as db:
        for table in (
            "users",
            "research_reviews",
            "long_running_jobs",
            "research_graph_revisions",
            "research_decisions",
            "finding_requests",
            "practitioner_drafts",
        ):
            db.exec_driver_sql(f"CREATE TABLE {table} (id CHAR(32) PRIMARY KEY)")
            db.exec_driver_sql(f"INSERT INTO {table} (id) VALUES ('original')")
        db.exec_driver_sql("CREATE TABLE editorial_decisions (action TEXT)")
        db.exec_driver_sql("INSERT INTO editorial_decisions VALUES ('approve')")
    command.stamp(config, BASE)
    command.upgrade(config, start)
    if start not in (BASE, DRAFTS, PUBLICATIONS, CHECKS, CORRECTIONS):
        _check_reading_join(engine, config, start)
        return
    if start in (CHECKS, CORRECTIONS):
        with engine.begin() as db:
            if start == CHECKS:
                db.exec_driver_sql(
                    "INSERT INTO reviewer_checks "
                    "(id,created_at,draft_id,topic_id,reviewer_id,verified_by,reference,expires_at) "
                    "VALUES ('v',CURRENT_TIMESTAMP,'original','t','r','a','private','2035-01-01')"
                )
            else:
                db.exec_driver_sql(
                    "INSERT INTO finding_drafts "
                    "(id,created_at,author_id,draft_id,number,is_current,revision_id,evidence,"
                    "reason,based_on_request_id) VALUES "
                    "('d',CURRENT_TIMESTAMP,'original','g',1,1,'r','{}','private','original')"
                )
        command.upgrade(config, COMBINED)
        with engine.connect() as db:
            assert db.exec_driver_sql("SELECT version_num FROM alembic_version").one() == (
                COMBINED,
            )
            checks = db.exec_driver_sql("SELECT reference, decision_id FROM reviewer_checks").all()
            origins = db.exec_driver_sql("SELECT based_on_request_id FROM finding_drafts").all()
            assert checks == ([("private", None)] if start == CHECKS else [])
            assert origins == ([("original",)] if start == CORRECTIONS else [])
            assert db.exec_driver_sql("SELECT human_confirmed FROM editorial_decisions").one() == (
                0,
            )
        return
    with engine.begin() as db:
        if start == DRAFTS:
            db.exec_driver_sql(
                "INSERT INTO finding_drafts "
                "(id,created_at,author_id,draft_id,number,is_current,revision_id,evidence,reason) "
                "VALUES ('d',CURRENT_TIMESTAMP,'original','group',1,1,'r','{}','private')"
            )
        if start == PUBLICATIONS:
            db.exec_driver_sql(
                "INSERT INTO physician_publications "
                "(id,created_at,clearance_id,draft_id,entry,publisher_id) "
                "VALUES ('p',CURRENT_TIMESTAMP,'original','original','referral','original')"
            )
    command.upgrade(config, JOIN)
    with engine.connect() as db:
        assert db.exec_driver_sql("SELECT version_num FROM alembic_version").scalars().all() == [
            JOIN
        ]
        assert db.exec_driver_sql("SELECT human_confirmed FROM editorial_decisions").one() == (0,)
        assert db.exec_driver_sql("SELECT id, ai_run_id FROM practitioner_drafts").one() == (
            "original",
            None,
        )
        drafts = db.exec_driver_sql("SELECT reason, is_current FROM finding_drafts").all()
        publications = db.exec_driver_sql(
            "SELECT entry, withdrawn_at FROM physician_publications"
        ).all()
        assert drafts == ([("private", 1)] if start == DRAFTS else [])
        assert publications == ([("referral", None)] if start == PUBLICATIONS else [])
    command.upgrade(config, CHECKS)
    with engine.connect() as db:
        assert db.exec_driver_sql("SELECT count(*) FROM reviewer_checks").scalar() == 0
        assert db.exec_driver_sql("SELECT human_confirmed FROM editorial_decisions").one() == (0,)
    command.downgrade(config, JOIN)
    assert not sa.inspect(engine).has_table("reviewer_checks")


def _check_reading_join(engine: sa.Engine, config: Config, start: str) -> None:
    """Keep the other side's rows and never grant review by migration."""
    citation = '[{"relation":"r","field":"limits"}]'
    support = '{"label":"Table 1"}'
    editions = '{"source":"edition"}'
    has_fields = start in (FIELDS, FIELD_CHECKS, COMBINED_HAS)
    has_publications = start in (HAS, COMBINED_HAS)
    has_opinions = has_fields or has_publications or start in (OPINIONS, JOURNAL)
    has_editions = has_opinions or start in (SOURCES, EDITIONS)
    has_checks = has_publications or start in (COMBINED, REVIEWED, EDITIONS, JOURNAL)
    edits = '[{"field":"timeframe","value":"First visit"}]'
    with engine.begin() as db:
        if start == FIELD_CHECKS:
            db.exec_driver_sql("UPDATE research_decisions SET field_check=?", (support,))
        if has_fields:
            db.exec_driver_sql("UPDATE research_graph_revisions SET field_edits=?", (edits,))
        if has_publications:
            db.exec_driver_sql(
                "INSERT INTO has_publications "
                "(id,created_at,run_id,publisher_id,entry,number,content_sha256,withdrawn_at) "
                "VALUES ('p',CURRENT_TIMESTAMP,'original','original','followup',1,?,CURRENT_TIMESTAMP)",
                ("a" * 64,),
            )
        if has_opinions:
            db.exec_driver_sql(
                "INSERT INTO evidence_opinions "
                "(id,created_at,review_id,actor_id,boundary,token,graph,card,reason) VALUES "
                "('o',CURRENT_TIMESTAMP,'original','original',?,'token','retain','revise','private')",
                (editions,),
            )
        if has_editions:
            db.exec_driver_sql("UPDATE research_graph_revisions SET source_versions=?", (editions,))
        if has_checks:
            db.exec_driver_sql(
                "INSERT INTO reviewer_checks "
                "(id,created_at,draft_id,topic_id,reviewer_id,verified_by,reference,expires_at) "
                "VALUES ('v',CURRENT_TIMESTAMP,'original','t','r','a','private','2035-01-01')"
            )
            db.exec_driver_sql("UPDATE practitioner_drafts SET ai_run_id='run'")
        if start != COMBINED:
            db.exec_driver_sql(
                "INSERT INTO selection_readings (revision_id,relation_id,request_id) "
                "VALUES ('original','r','original')"
            )
            db.exec_driver_sql("UPDATE practitioner_drafts SET citations=?", (citation,))
            if start != READINGS:
                db.exec_driver_sql("UPDATE selection_readings SET support=?", (support,))
    command.upgrade(config, INTEGRATED)
    with engine.connect() as db:
        assert db.exec_driver_sql("SELECT version_num FROM alembic_version").scalars().all() == [
            INTEGRATED
        ]
        assert db.exec_driver_sql("SELECT source_versions FROM research_graph_revisions").one() == (
            editions if has_editions else None,
        )
        opinions = db.exec_driver_sql(
            "SELECT boundary,graph,card,reason,actor_id FROM evidence_opinions"
        ).all()
        assert opinions == (
            [(editions, "retain", "revise", "private", "original")] if has_opinions else []
        )
        assert db.exec_driver_sql("SELECT field_edits FROM research_graph_revisions").one() == (
            edits if has_fields else None,
        )
        assert db.exec_driver_sql("SELECT id, field_check FROM research_decisions").one() == (
            "original",
            support if start == FIELD_CHECKS else None,
        )
        history = db.exec_driver_sql(
            "SELECT entry,withdrawn_at IS NOT NULL,validated_at FROM has_publications"
        ).all()
        assert history == ([("followup", 1, None)] if has_publications else [])
        assert db.exec_driver_sql("SELECT human_confirmed FROM editorial_decisions").one() == (0,)
        checks = db.exec_driver_sql("SELECT reference, decision_id FROM reviewer_checks").all()
        links = db.exec_driver_sql(
            "SELECT revision_id,relation_id,request_id,support FROM selection_readings"
        ).all()
        draft = db.exec_driver_sql("SELECT ai_run_id,citations FROM practitioner_drafts").one()
        assert checks == ([("private", None)] if has_checks else [])
        assert draft == ("run" if has_checks else None, None if start == COMBINED else citation)
        expected = support if start != READINGS else None
        assert links == ([] if start == COMBINED else [("original", "r", "original", expected)])
    assert sa.inspect(engine).has_table("has_publications")
    command.downgrade(config, JOURNAL)
    assert not sa.inspect(engine).has_table("has_publications")
    command.upgrade(config, INTEGRATED)
    assert sa.inspect(engine).has_table("has_publications")
