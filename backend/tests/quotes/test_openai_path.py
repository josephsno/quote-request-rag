"""Checks the OpenAI path against a fake OpenAI server, so it costs nothing."""
import json
from dataclasses import replace

import httpx
from fastapi.testclient import TestClient
from openai import OpenAI

from app import main
from app.core.config import settings
from app.quotes.pipeline import QuotePipeline


def fake_openai(calls, fail=False):
    def handle(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        calls.append((request.url.path, body))
        if fail:
            return httpx.Response(500, json={"error": {"message": "down"}})
        if request.url.path.endswith("/embeddings"):
            # Pretend "hearing" and "hard hat" have directions of their own
            def vector(text):
                text = text.lower()
                return [float("hearing" in text), float("hard hat" in text or "helmet white" in text), 0.1]

            data = [{"object": "embedding", "index": i, "embedding": vector(t)} for i, t in enumerate(body["input"])]
            return httpx.Response(200, json={"object": "list", "model": body["model"], "data": data, "usage": {"prompt_tokens": 7, "total_tokens": 7}})
        answer = {"company": "Acme", "contact_email": None, "needed_by": None, "items": [{"description": "hard hat", "quantity": 20}]}
        return httpx.Response(200, json={
            "id": "x", "object": "chat.completion", "created": 0, "model": body["model"],
            "choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": json.dumps(answer)}}],
            "usage": {"prompt_tokens": 100, "completion_tokens": 50, "total_tokens": 150},
        })

    return OpenAI(api_key="test", max_retries=0, http_client=httpx.Client(transport=httpx.MockTransport(handle)))


def test_meaning_finds_what_keywords_miss(tmp_path):
    calls = []
    config = replace(settings, index_dir=tmp_path, price_input=1.0, price_output=2.0, price_embedding=0.0)
    pipeline = QuotePipeline(config, client=fake_openai(calls))
    response = pipeline.run("Need 20 hard hats")

    assert response.mode == "openai" and response.company == "Acme"
    assert response.items[0].matches[0].sku == "HLM-WHT"
    assert response.items[0].status == "matched"
    # Only this request's tokens are counted, not the catalog's
    assert response.usage.embedding_tokens == 7
    assert response.usage.estimated_cost_usd == 0.0002

    chat = next(body for path, body in calls if path.endswith("/chat/completions"))
    assert chat["response_format"]["json_schema"]["strict"] is True


def test_catalog_is_embedded_once(tmp_path):
    calls = []
    config = replace(settings, index_dir=tmp_path)
    QuotePipeline(config, client=fake_openai(calls))
    QuotePipeline(config, client=fake_openai(calls))
    assert len(calls) == 1


def test_openai_failure_gives_a_clean_error(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "settings", replace(settings, api_key=""))
    with TestClient(main.app) as client:
        good = QuotePipeline(replace(settings, index_dir=tmp_path), client=fake_openai([]))
        good.llm.client = fake_openai([], fail=True)
        client.app.state.pipeline = good
        response = client.post("/api/v1/quotes/text", json={"text": "1 x drill"})
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "ai_unavailable"
    assert "down" not in response.text
