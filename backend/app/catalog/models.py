"""Data shapes of the catalog app: a product, and a product matched by search."""
from pydantic import BaseModel


class Product(BaseModel):
    sku: str
    name: str
    category: str
    specs: str
    description: str
    page: int  # page in the catalog PDF, so every match can be checked

    @property
    def search_text(self) -> str:
        return f"{self.name}. {self.category}. {self.specs}. {self.description}"


class Source(BaseModel):
    """Where in the catalog a match came from, so a person can check it."""

    document: str
    page: int
    excerpt: str


class Match(BaseModel):
    sku: str
    name: str
    score: float
    missing_specs: list[str]  # specs the customer asked for that this product lacks
    source: Source
