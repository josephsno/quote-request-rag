from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import main

REQUESTS = Path(__file__).resolve().parent.parent / "data" / "requests"


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(main, "settings", replace(main.settings, api_key=""))
    with TestClient(main.app) as test_client:
        yield test_client


def test_text_request(client):
    body = client.post("/quotes/text", json={"text": "1 x air compressor 100 l 230 V"}).json()
    assert body["mode"] == "offline"
    item = body["items"][0]
    assert item["quantity"] == 1 and item["status"] == "matched"
    assert item["matches"][0]["sku"] == "CMP-100"
    assert item["matches"][0]["source"]["page"] >= 1


@pytest.mark.parametrize("name, count", [("request.pdf", 3), ("request.eml", 4)])
def test_file_request(client, name, count):
    data = (REQUESTS / name).read_bytes()
    response = client.post("/quotes/file", files={"file": (name, data)})
    assert response.status_code == 200
    assert len(response.json()["items"]) == count


@pytest.mark.parametrize("name, data", [("a.pdf", b"not a pdf"), ("a.exe", b"x"), ("a.pdf", b"%PDF-broken")])
def test_bad_files_are_refused(client, name, data):
    assert client.post("/quotes/file", files={"file": (name, data)}).status_code == 422


def test_large_file_is_refused(client):
    data = b"a" * (5 * 1024 * 1024 + 1)
    assert client.post("/quotes/file", files={"file": ("a.txt", data)}).status_code == 413
