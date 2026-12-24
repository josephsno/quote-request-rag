"""Request text in, ranked products with sources out."""
import time
from collections.abc import Iterator

from openai import OpenAI

from ..catalog.services import CatalogService
from ..core.config import Settings
from ..core.database import Database
from .llm import OpenAIClient
from .offline import extract_offline
from .schemas import ItemResult, QuoteResponse, SummaryRequest, Usage
from .summary import offline_summary, word_by_word


class QuotePipeline:
    # Seconds between words of an offline summary, so it reads like one being written.
    word_delay = 0.03

    def __init__(self, settings: Settings, client: OpenAI | None = None, database: Database | None = None):
        self.settings = settings
        if client is None and settings.api_key:
            client = OpenAI(api_key=settings.api_key, timeout=30, max_retries=2)
        self.llm = OpenAIClient(client, settings.model, settings.embedding_model) if client else None
        self.mode = "openai" if self.llm else "offline"
        self.catalog = CatalogService.open(
            database or Database(settings.database_url),
            settings.catalog_path,
            embedder=self.llm.with_usage(Usage()) if self.llm else None,
            index_dir=settings.index_dir,
        )

    def run(self, text: str, unread_attachments: list[str] | None = None) -> QuoteResponse:
        started = time.perf_counter()
        usage = Usage()
        request = self.llm.extract(text, usage) if self.llm else extract_offline(text)
        results = self.find([item.description for item in request.items], usage)
        items = [
            ItemResult(
                description=item.description,
                quantity=item.quantity,
                status="matched" if confident else "needs_review",
                matches=matches,
            )
            for item, (confident, matches) in zip(request.items, results)
        ]
        usage.estimated_cost_usd = self.cost(usage)
        return QuoteResponse(
            mode=self.mode,
            company=request.company,
            contact_email=request.contact_email,
            needed_by=request.needed_by,
            items=items,
            unread_attachments=unread_attachments or [],
            latency_ms=round((time.perf_counter() - started) * 1000),
            usage=usage,
        )

    def summarize(self, request: SummaryRequest, usage: Usage) -> Iterator[str]:
        """The summary's text, piece by piece. Adds the tokens used to `usage` as it goes.

        With OpenAI, a failure to start raises AIUnavailable here, before anything is sent.
        """
        if self.llm:
            return self.llm.stream_summary(request.model_dump_json(exclude_none=True), usage)
        return word_by_word(offline_summary(request), self.word_delay)

    def find(self, descriptions: list[str], usage: Usage, limit: int = 3):
        embedder = self.llm.with_usage(usage) if self.llm else None
        return self.catalog.search.search(descriptions, limit, embedder)

    def cost(self, usage: Usage) -> float | None:
        """Estimated USD for these tokens: 0 offline, None when the prices aren't set."""
        if not self.llm:
            return 0.0
        s = self.settings
        if None in (s.price_input, s.price_output, s.price_embedding):
            return None
        total = (
            usage.input_tokens * s.price_input
            + usage.output_tokens * s.price_output
            + usage.embedding_tokens * s.price_embedding
        )
        return round(total / 1_000_000, 6)
