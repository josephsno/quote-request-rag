"""Checks reading the catalog, the text helpers and hybrid search, without the API."""
from pathlib import Path

import numpy as np
import pytest

from app.catalog.loader import load_catalog
from app.catalog.search import ProductSearch
from app.catalog.text import normalise, specs_in

CATALOG = Path(__file__).resolve().parents[2] / "data" / "catalog.pdf"


@pytest.fixture(scope="module")
def search():
    return ProductSearch(load_catalog(CATALOG))


@pytest.mark.parametrize("text", ["2500 kg", "2,500 kgs", "2.5 tonnes", "2500kg"])
def test_same_weight_written_differently(text):
    assert normalise(text) == "2500kg"


def test_specs_ignore_plain_numbers():
    assert specs_in("5 boxes, 230 V and 100 litres") == {"230v", "100l"}


def test_catalog_keeps_page_numbers():
    products = load_catalog(CATALOG)
    assert len(products) == 36
    assert products[0].page == 1 and products[-1].page == 9


def test_size_decides_between_similar_products(search):
    [(sure, matches)] = search.search(["hand pallet truck 2500 kg, 800 mm forks"])
    assert sure and matches[0].sku == "HPT-2500S"
    assert matches[0].source.page == 1


def test_size_we_do_not_sell_needs_review(search):
    [(sure, matches)] = search.search(["scissor lift table 1000 kg"])
    assert not sure and matches[0].missing_specs == ["1000kg"]


def test_unknown_product_needs_review(search):
    [(sure, _)] = search.search(["ergonomic office chair"])
    assert not sure


class HoistEmbedder:
    """Finds a chain hoist closest in meaning to "engine hoist", and the engine crane second, as OpenAI does."""

    model = "fake"

    def embed(self, texts: list[str]) -> np.ndarray:
        def vector(text: str) -> tuple[float, float]:
            if "Manual Chain Hoist 1000" in text or text.startswith("engine hoist"):
                return (1, 0)
            return (0.8, 0.6) if "Folding Workshop Crane" in text else (0, 1)

        return np.array([vector(text) for text in texts], dtype=np.float32)


def test_the_customers_words_decide_a_tie():
    # Keywords put the crane first ("for removing engines"), meaning puts the chain hoist first.
    search = ProductSearch(load_catalog(CATALOG), HoistEmbedder())
    [(_, matches)] = search.search(["engine hoist, 1000 kg"])
    assert [m.sku for m in matches[:2]] == ["ENG-1000", "CHB-1000"]
    assert matches[0].score == matches[1].score  # a tie, so this test is about breaking it
