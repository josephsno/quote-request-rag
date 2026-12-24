"""Read the product catalog PDF into ProductFields, one per product.

Each product becomes one record. Fixed-size chunks (say, every 1,000 characters)
could cut a product in half or mix two products together, which gives wrong matches.
"""
import re
from pathlib import Path

from pypdf import PdfReader

from .schemas import ProductFields

PRODUCT = re.compile(
    r"SKU:\s*(?P<sku>\S+)\s+"
    r"Name:\s*(?P<name>.+?)\s+"
    r"Category:\s*(?P<category>.+?)\s+"
    r"Specs:\s*(?P<specs>.+?)\s+"
    r"Description:\s*(?P<description>.+?)(?=\s+SKU:|\s+Page \d+|\s*$)",
    re.DOTALL,
)


def load_catalog(path: Path) -> list[ProductFields]:
    products = []
    for page_number, page in enumerate(PdfReader(path).pages, start=1):
        for found in PRODUCT.finditer(page.extract_text() or ""):
            fields = {key: " ".join(value.split()) for key, value in found.groupdict().items()}
            products.append(ProductFields(page=page_number, **fields))
    if not products:
        raise ValueError(f"No products found in {path}")
    return products
