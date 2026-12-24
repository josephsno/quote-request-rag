"""Summaries of quote results: plain sentences a salesperson reads before the item cards.

With an API key the LLM writes the summary and it streams as it is written. Offline, the
same facts are put into fixed sentences here, and streamed word by word so the screen
behaves the same either way.
"""
import re
import time
from collections.abc import Iterator

from .schemas import SummaryItem, SummaryRequest


def offline_summary(request: SummaryRequest) -> str:
    """The results in two or three plain sentences, without an LLM."""
    items = request.items
    if not items:
        return "No products were found in this request."
    sentence = f"{_count(len(items), 'product')} requested"
    if request.company:
        sentence += f" by {request.company}"
    if request.needed_by:
        sentence += f", needed by {request.needed_by}"
    sentences = [sentence + "."]

    matched = [item for item in items if item.status == "matched"]
    review = [item for item in items if item.status == "needs_review"]
    if matched:
        lines = ", ".join(_line(item) for item in matched)
        sentences.append(f"{len(matched)} matched: {lines}.")
    if review:
        lines = "; ".join(f"{item.description} ({_reason(item)})" for item in review)
        verb = "needs" if len(review) == 1 else "need"
        sentences.append(f"{len(review)} {verb} review: {lines}.")
    return " ".join(sentences)


def word_by_word(text: str, delay: float) -> Iterator[str]:
    """Yield `text` a word at a time (with the space before it), `delay` seconds apart."""
    for index, word in enumerate(re.findall(r"\s*\S+", text)):
        if index and delay:
            time.sleep(delay)
        yield word


def _count(n: int, noun: str) -> str:
    return f"{n} {noun}" if n == 1 else f"{n} {noun}s"


def _line(item: SummaryItem) -> str:
    sku = item.best.sku if item.best else "?"
    return f"{item.quantity} x {sku}" if item.quantity is not None else sku


def _reason(item: SummaryItem) -> str:
    # Same rule as the results screen: a best product that lacks no size was not relevant.
    if item.best and item.best.missing_specs:
        return f"{item.best.sku} lacks {', '.join(item.best.missing_specs)}"
    return "nothing in the catalog matches"
