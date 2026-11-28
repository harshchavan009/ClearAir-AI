"""Datetime serialization helpers ensuring naive DB datetimes always emit explicit UTC offsets."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional


def iso_utc(dt: Optional[datetime]) -> Optional[str]:
    """Return UTC ISO-8601 string even when SQLite strips tzinfo on DateTime columns."""
    if dt is None:
        return None
    aware = dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    return aware.isoformat()
