"""Checks /api/v1/products: paging, filtering, and adding, changing and removing products."""
import uuid

import pytest

from ..conftest import API, assert_error

PRESS = {
    "sku": "PRS-20",
    "name": "Hydraulic Workshop Press",
    "category": "Workshop",
    "specs": "Force 20 t, working height 950 mm",
    "description": "Floor press for bearings, bushes and bending.",
}


def quote(client, text: str) -> dict:
    return client.post(f"{API}/quotes/text", json={"text": text}).json()["items"][0]


# Reading


def test_new_products_come_last(client):
    client.post(f"{API}/products", json=PRESS)
    client.post(f"{API}/products", json={**PRESS, "sku": "PRS-30"})
    last = client.get(f"{API}/products", params={"offset": 36}).json()["items"]
    assert [p["sku"] for p in last] == ["PRS-20", "PRS-30"]


def test_products_are_paged(client):
    first = client.get(f"{API}/products", params={"limit": 10}).json()
    last = client.get(f"{API}/products", params={"limit": 10, "offset": 30}).json()
    assert (first["total"], first["limit"], first["offset"]) == (36, 10, 0)
    assert len(first["items"]) == 10 and len(last["items"]) == 6
    assert first["items"][0]["sku"] == "HPT-2000"  # the order they were added in
    assert first["items"][0]["page"] == 1  # imported from the catalog PDF


def test_products_filter_by_category(client):
    body = client.get(f"{API}/products", params={"category": "material HANDLING", "limit": 2}).json()
    assert body["total"] == 6 and len(body["items"]) == 2  # total counts the filter, not the page
    assert all(p["category"] == "Material handling" for p in body["items"])


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 101}, {"offset": -1}])
def test_bad_page_params_are_refused(client, params):
    assert_error(client.get(f"{API}/products", params=params), 422, "invalid_request")


def test_get_product(client):
    assert client.get(f"{API}/products/hpt-2500").json()["sku"] == "HPT-2500"
    assert_error(client.get(f"{API}/products/NOPE-1"), 404, "not_found")


# Adding


def test_added_product_is_listed_and_found_by_quotes(client):
    response = client.post(f"{API}/products", json=PRESS)
    assert response.status_code == 201
    created = response.json()
    assert {k: created[k] for k in PRESS} == PRESS and created["page"] is None
    assert uuid.UUID(created["id"]).version == 7
    assert created["created_at"] == created["updated_at"] and created["created_at"].endswith("Z")
    assert client.get(f"{API}/products/PRS-20").json() == created  # the same when read back
    assert client.get(f"{API}/products").json()["total"] == 37

    item = quote(client, "1 x hydraulic workshop press 20 t")
    assert item["status"] == "matched"
    assert item["matches"][0]["sku"] == "PRS-20"
    # Not from the PDF, so there is no page to point to
    assert item["matches"][0]["source"] == {"document": None, "page": None, "excerpt": PRESS["specs"]}


def test_sku_must_be_unique_in_any_case(client):
    assert_error(client.post(f"{API}/products", json={**PRESS, "sku": "hpt-2500"}), 409, "sku_taken")


@pytest.mark.parametrize(
    "change", [{"sku": "has space"}, {"sku": ""}, {"name": "   "}, {"specs": "x" * 2001}, {"name": None}]
)
def test_bad_products_are_refused(client, change):
    assert_error(client.post(f"{API}/products", json={**PRESS, **change}), 422, "invalid_request")


# Changing


def test_patch_changes_only_the_fields_sent(client):
    before = client.get(f"{API}/products/hpt-2500").json()
    response = client.patch(f"{API}/products/hpt-2500", json={"specs": "Capacity 2500 kg, fork length 1220 mm"})
    assert response.status_code == 200
    product = response.json()
    assert product["specs"] == "Capacity 2500 kg, fork length 1220 mm"
    assert product["name"] == "Hand Pallet Truck 2500" and product["page"] == 1
    assert product["id"] == before["id"] and product["created_at"] == before["created_at"]
    assert product["updated_at"] > before["updated_at"]  # ISO times in UTC sort as text

    # Search uses the new specs straight away
    assert quote(client, "1 x hand pallet truck 2500 kg 1220 mm")["matches"][0]["sku"] == "HPT-2500"


def test_patch_cannot_change_the_sku(client):
    response = client.patch(f"{API}/products/HPT-2500", json={"sku": "NEW-1"})
    assert_error(response, 422, "invalid_request")
    assert response.json()["error"]["details"][0]["field"] == "body.sku"
    assert client.get(f"{API}/products/HPT-2500").status_code == 200


def test_patch_unknown_product(client):
    assert_error(client.patch(f"{API}/products/NOPE-1", json={"name": "X"}), 404, "not_found")


# Removing


def test_deleted_product_is_gone_from_list_and_quotes(client):
    assert client.delete(f"{API}/products/CMP-100").status_code == 204
    assert_error(client.get(f"{API}/products/CMP-100"), 404, "not_found")
    assert client.get(f"{API}/products").json()["total"] == 35
    assert all(m["sku"] != "CMP-100" for m in quote(client, "1 x air compressor 100 l 230 V")["matches"])


def test_delete_unknown_product(client):
    assert_error(client.delete(f"{API}/products/NOPE-1"), 404, "not_found")


def test_deleting_twice_is_not_found(client):
    assert client.delete(f"{API}/products/CMP-100").status_code == 204
    assert_error(client.delete(f"{API}/products/CMP-100"), 404, "not_found")


def test_a_deleted_sku_can_be_added_again(client):
    client.delete(f"{API}/products/CMP-100")
    response = client.post(f"{API}/products", json={**PRESS, "sku": "CMP-100"})
    assert response.status_code == 201
    assert client.get(f"{API}/products/cmp-100").json()["name"] == PRESS["name"]
