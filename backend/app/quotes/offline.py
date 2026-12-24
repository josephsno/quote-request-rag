"""Simple rule-based extraction, used when there is no API key.

It only handles tidy requests ("2 x pallet truck 2500 kg"). It is here so the demo
and tests run for free, and as a baseline to compare the LLM against.
"""
import re

from .schemas import ExtractedRequest, RequestedItem

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
MEASURE_AHEAD = r"(?!(?:kgs?|kilos?|mm|cm|m|l|v|w|kw|bar|t|tons?|tonnes?|litres?|metres?|volts?)\b)"
# A comma or "and" starts a new item only before a quantity, not before a size like "1500 kg"
SPLIT = re.compile(
    rf"\n|;|\.\s|(?:,|\band)\s+(?=\d+\s*{MEASURE_AHEAD}[a-z])", re.IGNORECASE
)
LINE = re.compile(
    rf"(?<![\w.])(\d{{1,4}})\s*(?:x|pcs|pieces|units)?\s+{MEASURE_AHEAD}([a-z][^\n]{{3,}})",
    re.IGNORECASE,
)
NEEDED_BY = re.compile(r"\b(?:needed by|deliver(?:y|ed)? by|before)\s+([^\n.,;]+)", re.IGNORECASE)


def extract_offline(text: str) -> ExtractedRequest:
    email = EMAIL.search(text)
    needed = NEEDED_BY.search(text)
    body = NEEDED_BY.sub("", text)
    items = []
    for part in SPLIT.split(body):
        found = LINE.search(part)
        if found:
            items.append(
                RequestedItem(quantity=int(found.group(1)), description=found.group(2).strip(" .,"))
            )
    return ExtractedRequest(
        company=None,
        contact_email=email.group().rstrip(".") if email else None,
        needed_by=needed.group(1).strip() if needed else None,
        items=items,
    )
