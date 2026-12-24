"""Checks the shared pieces in app/core that the API tests don't reach directly."""
from datetime import datetime, timezone

from pydantic import TypeAdapter

from app.core.ids import uuid7
from app.core.schemas import UtcDatetime


def test_uuid7_ids_sort_in_the_order_they_were_made():
    ids = [uuid7() for _ in range(10_000)]  # many fall in the same millisecond
    assert ids == sorted(ids) and len(set(ids)) == len(ids)
    assert ids[0].version == 7 and ids[0].variant == "specified in RFC 4122"


def test_uuid7_starts_with_the_time():
    before = int(datetime.now(timezone.utc).timestamp() * 1000)
    assert abs((uuid7().int >> 80) - before) < 1000


def test_times_are_sent_as_utc():
    utc = TypeAdapter(UtcDatetime)
    assert utc.validate_python(datetime(2026, 1, 2, 3, 4)).tzinfo == timezone.utc  # SQLite: no zone
    assert utc.dump_json(utc.validate_python(datetime(2026, 1, 2, 3, 4))) == b'"2026-01-02T03:04:00Z"'
