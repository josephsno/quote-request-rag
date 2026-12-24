"""The base every table inherits: a UUID primary key, timestamps, and soft delete.

Like an abstract model in Django. A table subclasses Model instead of Base:

    class ProductRecord(Model):
        __tablename__ = "products"
        sku: Mapped[str] = ...

and gets `id`, `created_at`, `updated_at` and `deleted_at` without declaring them.

Soft delete: `record.soft_delete()` sets `deleted_at` instead of removing the row. Every
query on a Model table then leaves the row out, without the query saying so (see
_hide_deleted below). To see deleted rows, ask for them:

    session.scalars(select(ProductRecord).execution_options(include_deleted=True))
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Uuid, event
from sqlalchemy.orm import Mapped, ORMExecuteState, Session, mapped_column, with_loader_criteria

from .database import Base
from .ids import uuid7


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Model(Base):
    __abstract__ = True  # no table of its own; only its subclasses get one

    # UUIDv7, so sorting by id gives creation order. Set in Python, not by the database,
    # so a new row has its id before it is saved and both SQLite and Postgres behave the same.
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid7, sort_order=-1)  # first column
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    # Set again by SQLAlchemy on every UPDATE it makes. A change made with raw SQL won't touch it.
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    # Empty while the row is live. Indexed, because every query filters on it.
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None, index=True)

    def soft_delete(self) -> None:
        self.deleted_at = _now()


@event.listens_for(Session, "do_orm_execute")
def _hide_deleted(state: ORMExecuteState) -> None:
    """Leave soft-deleted rows out of every SELECT on a Model table, unless include_deleted=True."""
    if state.is_select and not state.execution_options.get("include_deleted", False):
        state.statement = state.statement.options(
            with_loader_criteria(Model, lambda cls: cls.deleted_at.is_(None), include_aliases=True)
        )
