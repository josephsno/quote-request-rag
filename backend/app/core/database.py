"""The database connection, shared by every app.

SQLite by default, so the demo needs nothing installed. Any SQLAlchemy URL works
(postgresql+psycopg://...), and nothing else changes.

Tables are created on startup with create_all. That is enough while tables only get
added; the first change to an existing column needs a migration tool such as Alembic.
"""
from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import StaticPool

IN_MEMORY = ("sqlite://", "sqlite:///:memory:")


class Base(DeclarativeBase):
    """The root of every table, so create_tables() finds them all. Tables subclass core.models.Model, not this."""


class Database:
    def __init__(self, url: str):
        options: dict = {}
        if url.startswith("sqlite"):
            # FastAPI runs routes in threads, and SQLite refuses that unless told it's fine.
            options["connect_args"] = {"check_same_thread": False}
            if url in IN_MEMORY:
                # Each connection to ":memory:" gets its own empty database; share one.
                options["poolclass"] = StaticPool
        else:
            # A hosted database closes connections that sit idle. Check each one before use
            # and replace it if it's dead, rather than failing the request.
            options["pool_pre_ping"] = True
            options["connect_args"] = {"connect_timeout": 10}  # seconds; fail fast, not hang
        self.engine = create_engine(url, **options)
        self._sessions = sessionmaker(self.engine, expire_on_commit=False)

    def create_tables(self) -> None:
        Base.metadata.create_all(self.engine)

    @contextmanager
    def session(self) -> Iterator[Session]:
        """One unit of work: committed if the block finishes, rolled back if it raises."""
        with self._sessions() as session:
            try:
                yield session
                session.commit()
            except Exception:
                session.rollback()
                raise
