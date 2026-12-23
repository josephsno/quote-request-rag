from pathlib import Path

import pytest

from app.catalog import load_catalog
from app.offline import extract_offline
from app.search import ProductSearch
from app.text import normalise, specs_in

CATALOG = Path(__file__).resolve().parent.parent / "data" / "catalog.pdf"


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


def test_offline_extraction_keeps_sizes_with_their_item():
    request = extract_offline("Need 2 x pallet truck, 1500 kg and 3 x helmets, delivery by 5 May")
    assert [(i.quantity, i.description) for i in request.items] == [
        (2, "pallet truck, 1500 kg"),
        (3, "helmets"),
    ]
    assert request.needed_by == "5 May"
