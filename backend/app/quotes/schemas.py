"""Data shapes of the quotes app: what was asked for, and what we answer."""
from typing import Literal

from pydantic import BaseModel, Field

from ..catalog.schemas import Match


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


class ItemResult(BaseModel):
    description: str
    quantity: int | None
    status: Literal["matched", "needs_review"]
    matches: list[Match]


class SummaryMatch(BaseModel):
    """The best product found for an item, as much of it as a summary needs."""

    sku: str = Field(max_length=64)
    name: str = Field(max_length=200)
    missing_specs: list[str] = Field(default=[], max_length=20)


class SummaryItem(BaseModel):
    description: str = Field(max_length=500)
    quantity: int | None = Field(default=None, ge=0)
    status: Literal["matched", "needs_review"]
    best: SummaryMatch | None = None


class SummaryRequest(BaseModel):
    """The results to summarise. The frontend sends what /quotes/text or /quotes/file answered."""

    model_config = {"extra": "forbid"}

    company: str | None = Field(default=None, max_length=200)
    needed_by: str | None = Field(default=None, max_length=100)
    items: list[SummaryItem] = Field(max_length=100)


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
    # Email attachments that could not be read, by file name. They may ask for more products.
    unread_attachments: list[str] = []
    latency_ms: int
    usage: Usage
