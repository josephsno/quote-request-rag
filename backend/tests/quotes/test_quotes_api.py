"""Checks POST /api/v1/quotes/text and /file in offline mode, including every error they send."""
import pytest

from ..conftest import API, DATA, assert_error


def test_text_request(client):
    body = client.post(f"{API}/quotes/text", json={"text": "1 x air compressor 100 l 230 V"}).json()
    assert body["mode"] == "offline"
    item = body["items"][0]
    assert item["quantity"] == 1 and item["status"] == "matched"
    assert item["matches"][0]["sku"] == "CMP-100"
    assert item["matches"][0]["source"]["page"] >= 1
    assert item["matches"][0]["category"] == "Compressed air"
    assert item["matches"][0]["description"].startswith("Workshop compressor")


@pytest.mark.parametrize("name, count", [("request.pdf", 3), ("request.eml", 4)])
def test_file_request(client, name, count):
    data = (DATA / "requests" / name).read_bytes()
    response = client.post(f"{API}/quotes/file", files={"file": (name, data)})
    assert response.status_code == 200
    assert len(response.json()["items"]) == count


@pytest.mark.parametrize("name, data", [("a.pdf", b"not a pdf"), ("a.exe", b"x"), ("a.pdf", b"%PDF-broken")])
def test_bad_files_are_refused(client, name, data):
    assert_error(client.post(f"{API}/quotes/file", files={"file": (name, data)}), 422, "unreadable_file")


def test_large_file_is_refused(client):
    data = b"a" * (5 * 1024 * 1024 + 1)
    assert_error(client.post(f"{API}/quotes/file", files={"file": ("a.txt", data)}), 413, "file_too_large")


def test_long_text_in_a_file_is_refused(client):
    data = ("1 x drill\n" * 2_500).encode()  # under 5 MB, over 20,000 characters
    assert_error(client.post(f"{API}/quotes/file", files={"file": ("a.txt", data)}), 422, "request_too_long")


def test_invalid_body_names_the_field(client):
    response = client.post(f"{API}/quotes/text", json={"text": ""})
    assert_error(response, 422, "invalid_request")
    assert response.json()["error"]["details"][0]["field"] == "body.text"
