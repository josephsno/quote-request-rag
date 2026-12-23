"""Data shapes shared by the pipeline and the API."""
from typing import Literal

from pydantic import BaseModel, Field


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


class RequestedItem(BaseModel):
    """One product line the customer asked for."""

    description: str = Field(description="The product wanted, with its size, rating or material")
    quantity: int | None = Field(description="How many, or null if the customer did not say")


class ExtractedRequest(BaseModel):
    """What the LLM must return. Used as its structured output schema."""

    company: str | None = Field(description="Customer's company, or null if not stated")
    contact_email: str | None = Field(description="Customer's email, or null if not stated")
    needed_by: str | None = Field(description="Delivery date exactly as written, or null")
    items: list[RequestedItem]


class Source(BaseModel):
    document: str
    page: int
    excerpt: str


class Match(BaseModel):
    sku: str
    name: str
    score: float
    missing_specs: list[str]  # specs the customer asked for that this product lacks
    source: Source


class ItemResult(BaseModel):
    description: str
    quantity: int | None
    status: Literal["matched", "needs_review"]
    matches: list[Match]


class Usage(BaseModel):
    input_tokens: int = 0
    output_tokens: int = 0
    embedding_tokens: int = 0
    estimated_cost_usd: float | None = None


class QuoteResponse(BaseModel):
    mode: Literal["openai", "offline"]
    company: str | None
    contact_email: str | None
    needed_by: str | None
    items: list[ItemResult]
    latency_ms: int
    usage: Usage
