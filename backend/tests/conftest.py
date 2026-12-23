"""Fixtures and helpers shared by every app's tests."""
from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import main

API = "/api/v1"
DATA = Path(__file__).resolve().parent.parent / "data"


@pytest.fixture
def client(monkeypatch):
    """The real app in offline mode: no API key, so no network and no cost."""
    monkeypatch.setattr(main, "settings", replace(main.settings, api_key=""))
    with TestClient(main.app) as test_client:
        yield test_client


def assert_error(response, status: int, code: str):
    """Every error must use the one format in app/core/handlers.py."""
    assert response.status_code == status
    error = response.json()["error"]
    assert error["code"] == code
    assert error["message"]
