"""Reports already received survive migrations 066 and 067 both ways."""

from pathlib import Path

import pytest
import sqlalchemy as sa
from alembic.config import Config

from alembic import command
from app.config import settings


def test_existing_reports_survive_upgrade_and_downgrade(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    database = (tmp_path / "feedback.sqlite").as_posix()
    monkeypatch.setattr(settings, "DATABASE_URL", f"sqlite+aiosqlite:///{database}")
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parents[1] / "alembic"))
    engine = sa.create_engine(f"sqlite:///{database}", poolclass=sa.pool.NullPool)
    with engine.begin() as db:
        db.exec_driver_sql("CREATE TABLE bug_reports (id TEXT PRIMARY KEY, message TEXT, resolved BOOLEAN)")
        db.exec_driver_sql("INSERT INTO bug_reports VALUES ('a', 'first', 0), ('b', 'second', 1)")
    before = {c["name"] for c in sa.inspect(engine).get_columns("bug_reports")}

    command.stamp(config, "065_join_field_checks")
    command.upgrade(config, "066_feedback_context")
    with engine.begin() as db:
        rows = db.exec_driver_sql("SELECT message, kind, captcha_nonce FROM bug_reports").all()
        assert sorted(rows) == [("first", None, None), ("second", None, None)]
        db.exec_driver_sql("UPDATE bug_reports SET captcha_nonce = 'n' WHERE id = 'a'")
    with pytest.raises(sa.exc.IntegrityError), engine.begin() as db:
        db.exec_driver_sql("UPDATE bug_reports SET captcha_nonce = 'n' WHERE id = 'b'")

    command.upgrade(config, "067_report_followup")
    with engine.connect() as db:
        rows = db.exec_driver_sql("SELECT id, status, internal_note FROM bug_reports").all()
        assert sorted(rows) == [("a", "new", None), ("b", "fixed", None)]

    command.downgrade(config, "065_join_field_checks")
    assert {c["name"] for c in sa.inspect(engine).get_columns("bug_reports")} == before
    with engine.connect() as db:
        assert db.exec_driver_sql("SELECT count(*) FROM bug_reports").scalar() == 2
