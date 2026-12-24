"""Checks CatalogService without HTTP: seeding, and what happens when search can't be rebuilt."""
import numpy as np
import pytest
from sqlalchemy import select

from app.catalog.models import ProductRecord
from app.catalog.schemas import ProductCreate, ProductUpdate
from app.catalog.services import CatalogService, SkuTaken
from app.core.database import Database
from app.quotes.llm import AIUnavailable

from ..conftest import DATA

NEW = ProductCreate(sku="NEW-1", name="Test Ladder", category="Access", specs="Height 3 m", description="A ladder.")


def id_of(catalog, sku: str):
    [product], _ = catalog.list_products(sku=sku)
    return product.id


class FlakyEmbedder:
    """Works until told to fail, like OpenAI going down while the app runs."""

    model = "fake"

    def __init__(self):
        self.fail = False

    def embed(self, texts: list[str]) -> np.ndarray:
        if self.fail:
            raise AIUnavailable()
        return np.ones((len(texts), 3), dtype=np.float32) / np.sqrt(3)


def test_empty_database_is_filled_once_from_the_pdf():
    database = Database("sqlite://")
    assert len(CatalogService.open(database, DATA / "catalog.pdf").search.products) == 36
    assert len(CatalogService.open(database, DATA / "catalog.pdf").search.products) == 36  # not 72


def test_change_is_kept_when_search_cannot_be_rebuilt():
    embedder = FlakyEmbedder()
    catalog = CatalogService.open(Database("sqlite://"), DATA / "catalog.pdf", embedder=embedder)
    embedder.fail = True

    created = catalog.create_product(NEW)

    assert catalog.get_product(created.id).name == "Test Ladder"  # saved
    assert not catalog.search_up_to_date
    assert len(catalog.search.products) == 36  # the old search keeps working

    embedder.fail = False
    catalog.delete_product(created.id)
    assert catalog.search_up_to_date


def test_search_works_with_no_products():
    catalog = CatalogService.open(Database("sqlite://"), DATA / "catalog.pdf")
    _, total = catalog.list_products(category=None, limit=100, offset=0)
    for product in catalog.list_products(category=None, limit=100, offset=0)[0]:
        catalog.delete_product(product.id)
    assert total == 36 and catalog.search.products == []
    assert catalog.search.search(["anything"]) == [(False, [])]


def deleted_rows(catalog) -> list[str]:
    query = select(ProductRecord).where(ProductRecord.deleted_at.is_not(None)).execution_options(include_deleted=True)
    with catalog.database.session() as session:
        return [r.sku for r in session.scalars(query)]


def test_delete_keeps_the_row_but_hides_it():
    catalog = CatalogService.open(Database("sqlite://"), DATA / "catalog.pdf")
    catalog.delete_product(id_of(catalog, "CMP-100"))

    assert deleted_rows(catalog) == ["CMP-100"]  # still in the table
    assert catalog.list_products(category=None, limit=100, offset=0)[1] == 35
    assert "CMP-100" not in [p.sku for p in catalog.search.products]


def test_a_deleted_sku_can_be_used_again():
    catalog = CatalogService.open(Database("sqlite://"), DATA / "catalog.pdf")
    catalog.delete_product(id_of(catalog, "CMP-100"))
    again = catalog.create_product(NEW.model_copy(update={"sku": "cmp-100"}))
    assert id_of(catalog, "CMP-100") == again.id
    assert deleted_rows(catalog) == ["CMP-100"]  # the old row is still there, still deleted


def test_deleting_everything_does_not_bring_the_pdf_back():
    database = Database("sqlite://")
    catalog = CatalogService.open(database, DATA / "catalog.pdf")
    for product in catalog.list_products(category=None, limit=100, offset=0)[0]:
        catalog.delete_product(product.id)
    assert CatalogService.open(database, DATA / "catalog.pdf").search.products == []


def test_reading_needs_no_database():
    catalog = CatalogService.open(Database("sqlite://"), DATA / "catalog.pdf")
    wanted = id_of(catalog, "CMP-100")
    catalog.database = None  # any use of it from here on fails

    assert catalog.get_product(wanted).sku == "CMP-100"
    assert catalog.list_products(q="pallets")[1] > 0
    assert sum(c.products for c in catalog.list_categories()) == 36


def test_what_is_read_after_changes_is_what_was_saved():
    database = Database("sqlite://")
    catalog = CatalogService.open(database, DATA / "catalog.pdf")
    created = catalog.create_product(NEW)
    catalog.update_product(id_of(catalog, "HPT-2500"), ProductUpdate(name="Renamed Truck"))
    catalog.delete_product(id_of(catalog, "CMP-100"))

    reopened = CatalogService.open(database, DATA / "catalog.pdf")
    assert catalog.list_products(limit=100) == reopened.list_products(limit=100)  # same products, same order
    assert catalog.list_products(limit=100)[0][-1].id == created.id


def test_a_change_that_is_not_saved_is_not_shown():
    catalog = CatalogService.open(Database("sqlite://"), DATA / "catalog.pdf")
    before = catalog.list_products(limit=100)
    with pytest.raises(SkuTaken):
        catalog.update_product(id_of(catalog, "HPT-2500"), ProductUpdate(name="Renamed", sku="CMP-100"))
    assert catalog.list_products(limit=100) == before
