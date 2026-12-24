"""Database tables of the catalog app. The shapes the API sends are in schemas.py."""
from sqlalchemy import Index, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from ..core.models import Model


class ProductRecord(Model):
    """A product. `id`, the timestamps and soft delete come from Model; the API finds products by sku."""

    __tablename__ = "products"

    sku: Mapped[str] = mapped_column(String(64), index=True)  # unique among live products: see below
    name: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(100), index=True)
    specs: Mapped[str] = mapped_column(Text)
    description: Mapped[str] = mapped_column(Text)
    # Page in the catalog PDF for products imported from it; empty for those added through the API.
    page: Mapped[int | None]


# One live product per SKU, in any case. Deleted products don't count, so a deleted SKU
# can be used again. Partial indexes like this work in both Postgres and SQLite.
_live = ProductRecord.deleted_at.is_(None)
Index(
    "uq_products_live_sku",
    func.lower(ProductRecord.sku),
    unique=True,
    postgresql_where=_live,
    sqlite_where=_live,
)
