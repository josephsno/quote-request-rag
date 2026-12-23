"""Checks GET /api/v1/products: paging, filtering and one product."""
import pytest

from ..conftest import API, assert_error


def test_products_are_paged(client):
    first = client.get(f"{API}/products", params={"limit": 10}).json()
    last = client.get(f"{API}/products", params={"limit": 10, "offset": 30}).json()
    assert (first["total"], first["limit"], first["offset"]) == (36, 10, 0)
    assert len(first["items"]) == 10 and len(last["items"]) == 6
    assert first["items"][0]["sku"] == "HPT-2000"  # catalog order


def test_products_filter_by_category(client):
    body = client.get(f"{API}/products", params={"category": "material HANDLING"}).json()
    assert body["total"] > 0
    assert all(p["category"] == "Material handling" for p in body["items"])


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 101}, {"offset": -1}])
def test_bad_page_params_are_refused(client, params):
    assert_error(client.get(f"{API}/products", params=params), 422, "invalid_request")


def test_get_product(client):
    assert client.get(f"{API}/products/hpt-2500").json()["sku"] == "HPT-2500"
    assert_error(client.get(f"{API}/products/NOPE-1"), 404, "not_found")
