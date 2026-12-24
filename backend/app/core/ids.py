"""UUIDv7 ids: unique like any UUID, but they sort by when they were made.

Sorting by id therefore gives creation order, and new rows land at the end of the
primary-key index instead of at random places in it, which keeps inserts fast.

Python adds uuid.uuid7() in 3.14. Until the project moves to it, this follows the same
layout (RFC 9562): 48 bits of Unix time in milliseconds, the version, a 12-bit counter
for ids made in the same millisecond, the variant, then 62 random bits.
"""
import os
import threading
import time
import uuid

_lock = threading.Lock()
_last_ms = 0
_counter = 0


def uuid7() -> uuid.UUID:
    """A new UUIDv7, always greater than the last one made in this process."""
    global _last_ms, _counter
    with _lock:
        ms = time.time_ns() // 1_000_000
        if ms > _last_ms:
            _last_ms = ms
            _counter = int.from_bytes(os.urandom(2), "big") & 0x7FF  # start low, leaving room to count up
        else:
            # Same millisecond, or the clock went back: count up so the order still holds.
            _counter += 1
            if _counter > 0xFFF:
                _last_ms += 1
                _counter = 0
        rand_b = int.from_bytes(os.urandom(8), "big") & ((1 << 62) - 1)
        value = (_last_ms << 80) | (0x7 << 76) | (_counter << 64) | (0b10 << 62) | rand_b
    return uuid.UUID(int=value)
