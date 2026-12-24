"""Checks what app/main.py owns: the health check and errors for routes that don't exist."""
from .conftest import API, assert_error


def test_health(client):
    assert client.get(f"{API}/health").json() == {
        "status": "ok",
        "mode": "offline",
        "products": 36,
        "search_up_to_date": True,
    }


def test_unknown_route_uses_the_error_format(client):
    assert_error(client.get(f"{API}/nothing-here"), 404, "not_found")


def test_wrong_method_uses_the_error_format(client):
    assert_error(client.delete(f"{API}/health"), 405, "method_not_allowed")
