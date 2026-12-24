"""Hybrid product search.

Keyword search (BM25) is good at exact words and part numbers.
Embedding search is good at meaning ("something to lift pallets").
A product that lacks a measurement the customer asked for loses part of both scores.
Reciprocal rank fusion (RRF) then joins the two rankings. When they tie, the customer's own words decide.
"""
import hashlib
import math
from collections import Counter
from pathlib import Path
from typing import Protocol

import numpy as np

from .schemas import Match, ProductFields, Source
from .text import specs_in, tokens

RRF_K = 60  # the usual value for RRF; higher makes the top ranks matter less
# Big enough to choose between similar products (a 2000 kg and a 2500 kg truck), small
# enough that a different product with the right size does not win.
MISSING_SPEC_PENALTY = 0.8
# Below both of these, a person should check the match. Tune them on real requests.
MIN_KEYWORD_COVERAGE = 0.5
MIN_SIMILARITY = 0.5


class Embedder(Protocol):
    model: str

    def embed(self, texts: list[str]) -> np.ndarray: ...


class KeywordIndex:
    """BM25 written out in full, so there is nothing hidden to explain."""

    def __init__(self, texts: list[str], k1: float = 1.5, b: float = 0.75):
        self.docs = [Counter(tokens(text)) for text in texts]
        self.lengths = [sum(doc.values()) for doc in self.docs]
        self.average = sum(self.lengths) / len(self.lengths) if self.docs else 1.0
        self.k1, self.b = k1, b
        self.seen_in = Counter(word for doc in self.docs for word in doc)

    def weight(self, word: str) -> float:
        """Rare words count for more than common ones."""
        n = self.seen_in[word]
        return math.log(1 + (len(self.docs) - n + 0.5) / (n + 0.5))

    def scores(self, query: str) -> list[float]:
        words = set(tokens(query))
        result = []
        for doc, length in zip(self.docs, self.lengths):
            norm = self.k1 * (1 - self.b + self.b * length / self.average)
            result.append(
                sum(self.weight(w) * doc[w] * (self.k1 + 1) / (doc[w] + norm) for w in words)
            )
        return result

    def coverage(self, query: str, position: int) -> float:
        """Share of the query's words, by weight, that this product contains (0 to 1)."""
        words = set(tokens(query))
        total = sum(self.weight(w) for w in words)
        if not total:
            return 0.0
        return sum(self.weight(w) for w in words if self.docs[position][w]) / total


class ProductSearch:
    def __init__(
        self,
        products: list[ProductFields],
        embedder: Embedder | None = None,
        index_dir: Path | None = None,
        document: str = "catalog.pdf",
    ):
        self.products = products
        self.embedder = embedder
        self.document = document
        self.keywords = KeywordIndex([p.search_text for p in products])
        self.vectors = self._catalog_vectors(index_dir) if embedder else None

    def _catalog_vectors(self, index_dir: Path | None) -> np.ndarray:
        """Embed each product once, and reuse its vector until its text or the model changes.

        Vectors are saved per product, so after one product changes only that one is embedded again.
        """
        texts = [p.search_text for p in self.products]
        if not texts:
            return np.zeros((0, 0), dtype=np.float32)
        model = self.embedder.model
        keys = [hashlib.sha256(f"{model}\n{text}".encode()).hexdigest()[:16] for text in texts]
        path = index_dir / f"vectors-{hashlib.sha256(model.encode()).hexdigest()[:8]}.npz" if index_dir else None
        saved: dict[str, np.ndarray] = {}
        if path and path.exists():
            with np.load(path) as stored:
                saved = {key: stored[key] for key in stored.files}
        todo = [(key, text) for key, text in zip(keys, texts) if key not in saved]
        if todo:
            for (key, _), vector in zip(todo, self.embedder.embed([text for _, text in todo])):
                saved[key] = vector
            if path:
                path.parent.mkdir(parents=True, exist_ok=True)
                np.savez(path, **{key: saved[key] for key in keys})  # drops vectors of removed products
        return np.stack([saved[key] for key in keys])

    def search(
        self, queries: list[str], limit: int = 3, embedder: Embedder | None = None
    ) -> list[tuple[bool, list[Match]]]:
        """For each query, return (is it a confident match, best products first).

        Pass an embedder to count one request's tokens on its own.
        """
        embedder = embedder or self.embedder
        query_vectors = embedder.embed(queries) if embedder and queries else None
        return [
            self._search_one(query, None if query_vectors is None else query_vectors[i], limit)
            for i, query in enumerate(queries)
        ]

    def _search_one(self, query, query_vector, limit):
        if not self.products:
            return False, []
        wanted = specs_in(query)
        missing = [sorted(wanted - specs_in(p.search_text)) for p in self.products]
        penalty = np.array([MISSING_SPEC_PENALTY if lacking else 1.0 for lacking in missing])

        fused = np.zeros(len(self.products))
        keyword_scores = np.array(self.keywords.scores(query)) * penalty
        _add_ranks(fused, keyword_scores, keep=keyword_scores > 0)
        similarity = None
        if query_vector is not None:
            similarity = self.vectors @ query_vector  # unit vectors, so this is cosine
            _add_ranks(fused, similarity * penalty, keep=np.ones(len(similarity), dtype=bool))

        # RRF only sees ranks, so two products tie when, say, each ranking puts the other one first.
        # Then the better keyword score wins; without it, whichever is earlier in the catalog would.
        ranked = np.lexsort((-keyword_scores, -fused))  # the last key sorts first
        order = [int(i) for i in ranked[:limit] if fused[i] > 0]
        if not order:
            return False, []
        best = order[0]
        relevant = self.keywords.coverage(query, best) >= MIN_KEYWORD_COVERAGE or (
            similarity is not None and similarity[best] >= MIN_SIMILARITY
        )
        confident = bool(relevant and not missing[best])
        return confident, [self._match(i, float(fused[i]), missing[i]) for i in order]

    def _match(self, position: int, score: float, missing: list[str]) -> Match:
        product = self.products[position]
        return Match(
            product_id=getattr(product, "id", None),
            sku=product.sku,
            name=product.name,
            category=product.category,
            description=product.description,
            score=round(score, 5),
            missing_specs=missing,
            source=Source(
                document=self.document if product.page else None,
                page=product.page,
                excerpt=product.specs,
            ),
        )


def _add_ranks(fused: np.ndarray, scores: np.ndarray, keep: np.ndarray) -> None:
    for rank, position in enumerate(np.argsort(-scores, kind="stable"), start=1):
        if keep[position]:
            fused[position] += 1 / (RRF_K + rank)
