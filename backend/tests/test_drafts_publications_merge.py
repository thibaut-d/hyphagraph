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


@pytest.mark.parametrize("start", [BASE, DRAFTS, PUBLICATIONS, CHECKS, CORRECTIONS])
def test_merge_keeps_existing_revisions(
    start: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    database = (tmp_path / "merge.sqlite").as_posix()
    monkeypatch.setattr(settings, "DATABASE_URL", f"sqlite+aiosqlite:///{database}")
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parents[1] / "alembic"))
    scripts = ScriptDirectory.from_config(config)
    assert scripts.get_current_head()
    assert JOIN in {step.revision for step in scripts.walk_revisions()}

    # Only the existing tables referenced by the two branches are needed.
    engine = sa.create_engine(f"sqlite:///{database}", poolclass=sa.pool.NullPool)
    with engine.begin() as db:
        for table in (
            "users",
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
