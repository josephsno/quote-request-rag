"""Field types that every app's schemas share."""
from datetime import datetime, timezone
from typing import Annotated

from pydantic import AfterValidator


def _as_utc(value: datetime) -> datetime:
    # SQLite stores times without a zone; every time we store is UTC, so say so.
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


# A time the API sends. Always UTC, so clients see "2026-12-24T09:30:00Z" from any database.
UtcDatetime = Annotated[datetime, AfterValidator(_as_utc)]
