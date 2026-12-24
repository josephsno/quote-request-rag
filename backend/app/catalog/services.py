"""Reading and changing products, with a copy in memory for reading.

Every live product is loaded at startup. Reads and search use that copy, so they are fast even
when a hosted database is slow or asleep; only changes go to the database. Every change goes
through CatalogService, which saves it, then updates the copy and search. Routes and the quote
pipeline use this class; nothing else touches the products table, and one process runs at a time:
a change made straight in the database shows after a restart.
"""
import logging
import threading
import uuid
from collections import Counter
from pathlib import Path

from sqlalchemy import func, select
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


def _not_found(product_id: uuid.UUID) -> NotFound:
    return NotFound(f"No product has the id {product_id}.")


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
        # One change at a time, from saving to updating the copy, so the copy never ends on the older of two.
        self._changing = threading.Lock()
        self._products = self._load_products()  # by id; replaced whole, never edited, so reads need no lock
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
        # "pallets" finds "pallet truck".
        words = [singular(word) for word in (q or "").lower().split()]

        def wanted(p: Product) -> bool:
            searched = [text.lower() for text in (p.sku, p.name, p.category, p.specs)]
            return (
                all(any(word in text for text in searched) for word in words)
                and (not sku or p.sku.lower() == sku.lower())
                and (not category or p.category.lower() == category.lower())
            )

        found = [p for p in self._products.values() if wanted(p)]
        return found[offset : offset + limit], len(found)

    def list_categories(self) -> list[CategoryCount]:
        """Every category that has a live product, A to Z, with how many products it has."""
        counts = Counter(p.category for p in self._products.values())
        return [CategoryCount(name=name, products=counts[name]) for name in sorted(counts, key=str.lower)]

    def get_product(self, product_id: uuid.UUID) -> Product:
        product = self._products.get(product_id)
        if product is None:
            raise _not_found(product_id)
        return product

    def catalog_file(self) -> Path:
        """The PDF the products were imported from, so a person can check a match against its page."""
        if not self.catalog_pdf.is_file():
            raise NotFound("The catalog PDF is not on the server.")
        return self.catalog_pdf

    # Changing. Each one commits, then updates the copy and search. Queries never see soft-deleted rows.

    def create_product(self, data: ProductCreate) -> Product:
        with self._changing:
            with self.database.session() as session:
                if self._lookup(session, data.sku):
                    raise SkuTaken(f"A product with the SKU {data.sku} already exists.")
                record = ProductRecord(**data.model_dump())
                session.add(record)
                session.flush()
                product = Product.model_validate(record)
            self._remember({**self._products, product.id: product})
            return product

    def update_product(self, product_id: uuid.UUID, data: ProductUpdate) -> Product:
        with self._changing:
            with self.database.session() as session:
                record = self._find(session, product_id)
                if data.sku is not None and data.sku.lower() != record.sku.lower() and self._lookup(session, data.sku):
                    raise SkuTaken(f"A product with the SKU {data.sku} already exists.")
                for field, value in data.model_dump(exclude_unset=True).items():
                    setattr(record, field, value)
                session.flush()  # writes the change, which sets updated_at; read the record after that
                product = Product.model_validate(record)
            self._remember({**self._products, product.id: product})
            return product

    def delete_product(self, product_id: uuid.UUID) -> None:
        """Soft delete: the row stays, with deleted_at set, and drops out of every query and search."""
        with self._changing:
            with self.database.session() as session:
                self._find(session, product_id).soft_delete()
            self._remember({id: p for id, p in self._products.items() if id != product_id})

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
            raise _not_found(product_id)
        return record

    def _load_products(self) -> dict[uuid.UUID, Product]:
        """Every live product by its id, in the order they were added."""
        with self.database.session() as session:
            records = session.scalars(select(ProductRecord).order_by(ProductRecord.id))
            return {r.id: Product.model_validate(r) for r in records}

    def _build_search(self) -> ProductSearch:
        return ProductSearch(list(self._products.values()), self.embedder, self.index_dir, self.catalog_pdf.name)

    def _remember(self, products: dict[uuid.UUID, Product]) -> None:
        """Take in a saved change: replace the copy, then rebuild search. If embedding fails, keep the old search.

        The change is already saved by then, so it is not undone. Search catches up on the
        next change or restart, and /health reports it as out of date until then.
        """
        self._products = products
        try:
            self.search = self._build_search()  # swapped in whole, so a quote never sees half of it
            self.search_up_to_date = True
        except AppError:
            log.warning("Search could not be rebuilt after a product change", exc_info=True)
            self.search_up_to_date = False
