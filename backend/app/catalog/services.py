"""Reading and changing products, with search kept in step with the database.

Every change goes through CatalogService, so search is rebuilt after each one. Routes
and the quote pipeline use this class; nothing else touches the products table.
"""
import logging
import threading
import uuid
from pathlib import Path

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..core.database import Database
from ..core.exceptions import AppError, Conflict, NotFound
from .loader import load_catalog
from .models import ProductRecord
from .schemas import CategoryCount, Product, ProductCreate, ProductUpdate
from .search import Embedder, ProductSearch
from .text import singular

log = logging.getLogger(__name__)


class SkuTaken(Conflict):
    code = "sku_taken"


class CatalogService:
    def __init__(
        self,
        database: Database,
        embedder: Embedder | None = None,
        index_dir: Path | None = None,
        catalog_pdf: Path = Path("catalog.pdf"),
    ):
        self.database = database
        self.embedder, self.index_dir, self.catalog_pdf = embedder, index_dir, catalog_pdf
        self.search_up_to_date = True
        self._rebuilding = threading.Lock()  # two changes at once must not rebuild in parallel
        self.search = self._build_search()

    @classmethod
    def open(cls, database: Database, catalog_pdf: Path, **options) -> "CatalogService":
        """Create the tables, fill an empty database from the catalog PDF, and build search."""
        database.create_tables()
        with database.session() as session:
            # Count deleted products too: deleting every product must not bring the PDF back.
            every_product = select(func.count()).select_from(ProductRecord).execution_options(include_deleted=True)
            if not session.scalar(every_product):
                session.add_all(ProductRecord(**p.model_dump()) for p in load_catalog(catalog_pdf))
        return cls(database, catalog_pdf=catalog_pdf, **options)

    # Reading

    def list_products(
        self,
        *,
        category: str | None = None,
        sku: str | None = None,
        q: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Product], int]:
        """One page of products in the order they were added (ids are UUIDv7), and how many match in all.

        `q` is what a person types to find a product: each word must be part of its SKU, name,
        category or specs. `sku` matches one whole SKU.
        """
        query = select(ProductRecord)
        searched = (ProductRecord.sku, ProductRecord.name, ProductRecord.category, ProductRecord.specs)
        for word in (q or "").lower().split():
            # "pallets" finds "pallet truck". autoescape: a typed % or _ is only a character.
            part = singular(word)
            query = query.where(or_(*(column.icontains(part, autoescape=True) for column in searched)))
        if sku:
            query = query.where(func.lower(ProductRecord.sku) == sku.lower())
        if category:
            query = query.where(func.lower(ProductRecord.category) == category.lower())
        with self.database.session() as session:
            total = session.scalar(select(func.count()).select_from(query.subquery()))
            records = session.scalars(query.order_by(ProductRecord.id).limit(limit).offset(offset))
            return [Product.model_validate(r) for r in records], total

    def list_categories(self) -> list[CategoryCount]:
        """Every category that has a live product, A to Z, with how many products it has."""
        query = (
            select(ProductRecord.category, func.count())
            .group_by(ProductRecord.category)
            .order_by(func.lower(ProductRecord.category))
        )
        with self.database.session() as session:
            return [CategoryCount(name=name, products=count) for name, count in session.execute(query)]

    def get_product(self, product_id: uuid.UUID) -> Product:
        with self.database.session() as session:
            return Product.model_validate(self._find(session, product_id))

    def catalog_file(self) -> Path:
        """The PDF the products were imported from, so a person can check a match against its page."""
        if not self.catalog_pdf.is_file():
            raise NotFound("The catalog PDF is not on the server.")
        return self.catalog_pdf

    # Changing. Each one commits, then rebuilds search. Queries never see soft-deleted rows.

    def create_product(self, data: ProductCreate) -> Product:
        with self.database.session() as session:
            if self._lookup(session, data.sku):
                raise SkuTaken(f"A product with the SKU {data.sku} already exists.")
            record = ProductRecord(**data.model_dump())
            session.add(record)
            session.flush()
            product = Product.model_validate(record)
        self._refresh()
        return product

    def update_product(self, product_id: uuid.UUID, data: ProductUpdate) -> Product:
        with self.database.session() as session:
            record = self._find(session, product_id)
            if data.sku is not None and data.sku.lower() != record.sku.lower() and self._lookup(session, data.sku):
                raise SkuTaken(f"A product with the SKU {data.sku} already exists.")
            for field, value in data.model_dump(exclude_unset=True).items():
                setattr(record, field, value)
            session.flush()  # writes the change, which sets updated_at; read the record after that
            product = Product.model_validate(record)
        self._refresh()
        return product

    def delete_product(self, product_id: uuid.UUID) -> None:
        """Soft delete: the row stays, with deleted_at set, and drops out of every query and search."""
        with self.database.session() as session:
            self._find(session, product_id).soft_delete()
        self._refresh()

    # Inside

    @staticmethod
    def _lookup(session: Session, sku: str) -> ProductRecord | None:
        """The live product with this SKU, matched without regard to case, as people type them both ways."""
        return session.scalar(select(ProductRecord).where(func.lower(ProductRecord.sku) == sku.lower()))

    @staticmethod
    def _find(session: Session, product_id: uuid.UUID) -> ProductRecord:
        # A select, not session.get(): get() can return a row from the session's memory
        # without running a query, which would skip the filter that hides deleted rows.
        record = session.scalar(select(ProductRecord).where(ProductRecord.id == product_id))
        if record is None:
            raise NotFound(f"No product has the id {product_id}.")
        return record

    def _build_search(self) -> ProductSearch:
        with self.database.session() as session:
            records = session.scalars(select(ProductRecord).order_by(ProductRecord.id))
            products = [Product.model_validate(r) for r in records]
        return ProductSearch(products, self.embedder, self.index_dir, self.catalog_pdf.name)

    def _refresh(self) -> None:
        """Rebuild search from the database. If embedding fails, keep the old search.

        The change is already saved by then, so it is not undone. Search catches up on the
        next change or restart, and /health reports it as out of date until then.
        """
        with self._rebuilding:
            try:
                self.search = self._build_search()  # swapped in whole, so a quote never sees half of it
                self.search_up_to_date = True
            except AppError:
                log.warning("Search could not be rebuilt after a product change", exc_info=True)
                self.search_up_to_date = False
