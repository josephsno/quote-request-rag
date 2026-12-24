"""Checks /api/v1/products: paging, filtering, and adding, changing and removing products by id."""
import uuid

import pytest

from app import main

from ..conftest import API, DATA, assert_error

PRESS = {
    "sku": "PRS-20",
    "name": "Hydraulic Workshop Press",
    "category": "Workshop",
    "specs": "Force 20 t, working height 950 mm",
    "description": "Floor press for bearings, bushes and bending.",
}
UNKNOWN_ID = "01a2a556-0000-7000-8000-000000000000"


def quote(client, text: str) -> dict:
    return client.post(f"{API}/quotes/text", json={"text": text}).json()["items"][0]


def by_sku(client, sku: str) -> dict:
    """Find a product the way a client would: filter the list by SKU."""
    [product] = client.get(f"{API}/products", params={"sku": sku}).json()["items"]
    return product


# Reading


def test_products_are_paged(client):
    first = client.get(f"{API}/products", params={"limit": 10}).json()
    last = client.get(f"{API}/products", params={"limit": 10, "offset": 30}).json()
    assert (first["total"], first["limit"], first["offset"]) == (36, 10, 0)
    assert len(first["items"]) == 10 and len(last["items"]) == 6
    assert first["items"][0]["sku"] == "HPT-2000"  # the order they were added in
    assert first["items"][0]["page"] == 1  # imported from the catalog PDF


def test_new_products_come_last(client):
    client.post(f"{API}/products", json=PRESS)
    client.post(f"{API}/products", json={**PRESS, "sku": "PRS-30"})
    last = client.get(f"{API}/products", params={"offset": 36}).json()["items"]
    assert [p["sku"] for p in last] == ["PRS-20", "PRS-30"]


def test_catalog_pdf_opens_in_the_browser(client):
    response = client.get(f"{API}/products/catalog-pdf")
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"].startswith("inline")
    assert response.content == (DATA / "catalog.pdf").read_bytes()


def test_missing_catalog_pdf_is_not_found(client, tmp_path):
    main.app.state.catalog.catalog_pdf = tmp_path / "gone.pdf"
    assert_error(client.get(f"{API}/products/catalog-pdf"), 404, "not_found")


def test_products_filter_by_category(client):
    body = client.get(f"{API}/products", params={"category": "material HANDLING", "limit": 2}).json()
    assert body["total"] == 6 and len(body["items"]) == 2  # total counts the filter, not the page
    assert all(p["category"] == "Material handling" for p in body["items"])


@pytest.mark.parametrize(
    "q, skus",
    [
        ("pallet truck", {"HPT-2000", "HPT-2500", "HPT-2500S", "EPT-1500"}),
        ("TRUCKS pallets", {"HPT-2000", "HPT-2500", "HPT-2500S", "EPT-1500"}),  # any case, order or plural
        ("hpt-25", {"HPT-2500", "HPT-2500S"}),  # part of a SKU
        ("pallet 800 mm", {"HPT-2500S"}),  # words from the name and the specs
        ("100%", set()),  # % is a character, not "anything"
        ("unicorn", set()),
    ],
)
def test_products_are_found_by_words(client, q, skus):
    body = client.get(f"{API}/products", params={"q": q}).json()
    assert {p["sku"] for p in body["items"]} == skus
    assert body["total"] == len(skus)


def test_search_works_with_a_category_and_ignores_blanks(client):
    lifting = client.get(f"{API}/products", params={"q": "pallet truck", "category": "Lifting"}).json()
    assert lifting["total"] == 0
    assert client.get(f"{API}/products", params={"q": "  "}).json()["total"] == 36


def test_long_search_is_refused(client):
    assert_error(client.get(f"{API}/products", params={"q": "x" * 101}), 422, "invalid_request")


def test_products_filter_by_sku_in_any_case(client):
    body = client.get(f"{API}/products", params={"sku": "hpt-2500"}).json()
    assert body["total"] == 1 and body["items"][0]["sku"] == "HPT-2500"
    assert client.get(f"{API}/products", params={"sku": "NOPE-1"}).json()["total"] == 0


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 101}, {"offset": -1}])
def test_bad_page_params_are_refused(client, params):
    assert_error(client.get(f"{API}/products", params=params), 422, "invalid_request")


def test_categories_are_listed_with_counts(client):
    categories = client.get(f"{API}/products/categories").json()
    names = [c["name"] for c in categories]
    assert names == sorted(names, key=str.lower)
    assert sum(c["products"] for c in categories) == 36
    assert {"name": "Material handling", "products": 6} in categories


def test_categories_follow_changes(client):
    created = client.post(f"{API}/products", json=PRESS).json()
    assert {"name": "Workshop", "products": 1} in client.get(f"{API}/products/categories").json()

    client.delete(f"{API}/products/{created['id']}")
    names = [c["name"] for c in client.get(f"{API}/products/categories").json()]
    assert "Workshop" not in names  # deleted products don't count


def test_get_product_by_id(client):
    product = by_sku(client, "HPT-2500")
    assert client.get(f"{API}/products/{product['id']}").json() == product


def test_get_unknown_or_malformed_id(client):
    assert_error(client.get(f"{API}/products/{UNKNOWN_ID}"), 404, "not_found")
    response = client.get(f"{API}/products/HPT-2500")  # a SKU is not an id
    assert_error(response, 422, "invalid_request")
    assert response.json()["error"]["details"][0]["field"] == "path.product_id"


# Adding


def test_added_product_is_listed_and_found_by_quotes(client):
    response = client.post(f"{API}/products", json=PRESS)
    assert response.status_code == 201
    created = response.json()
    assert {k: created[k] for k in PRESS} == PRESS and created["page"] is None
    assert uuid.UUID(created["id"]).version == 7
    assert created["created_at"] == created["updated_at"] and created["created_at"].endswith("Z")
    assert client.get(f"{API}/products/{created['id']}").json() == created  # the same when read back
    assert client.get(f"{API}/products").json()["total"] == 37

    item = quote(client, "1 x hydraulic workshop press 20 t")
    assert item["status"] == "matched"
    match = item["matches"][0]
    assert match["sku"] == "PRS-20" and match["product_id"] == created["id"]  # links back to the product
    # Not from the PDF, so there is no page to point to
    assert match["source"] == {"document": None, "page": None, "excerpt": PRESS["specs"]}


def test_sku_must_be_unique_in_any_case(client):
    assert_error(client.post(f"{API}/products", json={**PRESS, "sku": "hpt-2500"}), 409, "sku_taken")


@pytest.mark.parametrize(
    "change", [{"sku": "has space"}, {"sku": ""}, {"name": "   "}, {"specs": "x" * 2001}, {"name": None}]
)
def test_bad_products_are_refused(client, change):
    assert_error(client.post(f"{API}/products", json={**PRESS, **change}), 422, "invalid_request")


# Changing


def test_patch_changes_only_the_fields_sent(client):
    before = by_sku(client, "HPT-2500")
    url = f"{API}/products/{before['id']}"
    response = client.patch(url, json={"specs": "Capacity 2500 kg, fork length 1220 mm"})
    assert response.status_code == 200
    product = response.json()
    assert product["specs"] == "Capacity 2500 kg, fork length 1220 mm"
    assert product["name"] == "Hand Pallet Truck 2500" and product["page"] == 1
    assert product["id"] == before["id"] and product["created_at"] == before["created_at"]
    assert product["updated_at"] > before["updated_at"]  # ISO times in UTC sort as text

    # Search uses the new specs straight away
    assert quote(client, "1 x hand pallet truck 2500 kg 1220 mm")["matches"][0]["sku"] == "HPT-2500"


def test_patch_can_change_the_sku(client):
    product = by_sku(client, "HPT-2500")
    changed = client.patch(f"{API}/products/{product['id']}", json={"sku": "HPT-2500-V2"}).json()
    assert changed["sku"] == "HPT-2500-V2" and changed["id"] == product["id"]  # same product, same id
    assert client.get(f"{API}/products", params={"sku": "HPT-2500"}).json()["total"] == 0


def test_patch_to_a_taken_sku_is_refused(client):
    product = by_sku(client, "HPT-2500")
    assert_error(client.patch(f"{API}/products/{product['id']}", json={"sku": "hpt-2000"}), 409, "sku_taken")
    # Its own SKU in another case is fine
    assert client.patch(f"{API}/products/{product['id']}", json={"sku": "hpt-2500"}).status_code == 200


def test_patch_refuses_unknown_fields(client):
    product = by_sku(client, "HPT-2500")
    response = client.patch(f"{API}/products/{product['id']}", json={"colour": "red"})
    assert_error(response, 422, "invalid_request")
    assert response.json()["error"]["details"][0]["field"] == "body.colour"


def test_patch_unknown_product(client):
    assert_error(client.patch(f"{API}/products/{UNKNOWN_ID}", json={"name": "X"}), 404, "not_found")


# Removing


def test_deleted_product_is_gone_from_list_and_quotes(client):
    product = by_sku(client, "CMP-100")
    assert client.delete(f"{API}/products/{product['id']}").status_code == 204
    assert_error(client.get(f"{API}/products/{product['id']}"), 404, "not_found")
    assert client.get(f"{API}/products").json()["total"] == 35
    assert all(m["sku"] != "CMP-100" for m in quote(client, "1 x air compressor 100 l 230 V")["matches"])


def test_delete_unknown_product(client):
    assert_error(client.delete(f"{API}/products/{UNKNOWN_ID}"), 404, "not_found")


def test_deleting_twice_is_not_found(client):
    product = by_sku(client, "CMP-100")
    assert client.delete(f"{API}/products/{product['id']}").status_code == 204
    assert_error(client.delete(f"{API}/products/{product['id']}"), 404, "not_found")


def test_a_deleted_sku_can_be_added_again(client):
    old = by_sku(client, "CMP-100")
    client.delete(f"{API}/products/{old['id']}")
    response = client.post(f"{API}/products", json={**PRESS, "sku": "CMP-100"})
    assert response.status_code == 201
    new = by_sku(client, "cmp-100")
    assert new["name"] == PRESS["name"] and new["id"] != old["id"]  # a new product, not the old one back
