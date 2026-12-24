"""Data shapes of the catalog app: products as the API sends and receives them, and search results.

The database table is in models.py. These are kept apart so the API can change shape
without a database change, and the other way round.
"""
import uuid
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

from ..core.schemas import UtcDatetime

# SKUs are typed and read by people, and used in ?sku= filters: letters, digits and hyphens only.
Sku = Annotated[str, Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9][A-Za-z0-9-]*$")]
Name = Annotated[str, Field(min_length=1, max_length=200)]
Category = Annotated[str, Field(min_length=1, max_length=100)]
LongText = Annotated[str, Field(min_length=1, max_length=2000)]


class ProductFields(BaseModel):
    """What a product says about itself, before it is stored. The catalog PDF is read into these."""

    model_config = ConfigDict(from_attributes=True)  # so model_validate(record) works

    sku: str
    name: str
    category: str
    specs: str
    description: str
    page: int | None = None  # page in the catalog PDF; empty for products added through the API

    @property
    def search_text(self) -> str:
        return f"{self.name}. {self.category}. {self.specs}. {self.description}"


class Product(ProductFields):
    """A stored product, as the API sends it."""

    id: uuid.UUID
    created_at: UtcDatetime
    updated_at: UtcDatetime


class ProductCreate(BaseModel):
    # Refuse unknown fields, so a typo is reported, not ignored.
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    sku: Sku
    name: Name
    category: Category
    specs: LongText
    description: LongText


class ProductUpdate(BaseModel):
    """Only the fields that are sent change. A product is found by its id, so even the SKU can change."""

    # Refuse unknown fields, so a typo is reported, not ignored.
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    sku: Sku | None = None
    name: Name | None = None
    category: Category | None = None
    specs: LongText | None = None
    description: LongText | None = None


class CategoryCount(BaseModel):
    """One category and how many live products are in it."""

    name: str
    products: int


class Source(BaseModel):
    """Where a match came from, so a person can check it.

    `document` and `page` are empty for a product that was added through the API,
    not imported from the catalog PDF.
    """

    document: str | None
    page: int | None
    excerpt: str


class Match(BaseModel):
    # The product's id, for /api/v1/products/{id}. Empty only when search runs on products
    # read straight from the PDF, outside the app (as some tests do).
    product_id: uuid.UUID | None
    sku: str
    name: str
    category: str
    description: str
    score: float
    missing_specs: list[str]  # specs the customer asked for that this product lacks
    source: Source
