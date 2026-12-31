"""Datetime helpers for database-safe UTC timestamps."""

from __future__ import annotations

from datetime import datetime, timezone


def utc(value: datetime) -> datetime:
    """Restore the UTC offset that SQLite strips from TimestampMixin values."""
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def utc_now_naive() -> datetime:
    """Return the current UTC time without tzinfo for naive DB timestamp columns."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
