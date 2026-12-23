# Backend

FastAPI app that matches quote requests to catalog products. The rules are in [../docs/CONVENTIONS.md](../docs/CONVENTIONS.md); this file covers commands and the rules that are easiest to miss.

## Commands (run from backend/; the venv is at the repo root)

```
../.venv/Scripts/python -m uvicorn app.main:app --reload   # API on :8000, docs at /docs
../.venv/Scripts/python -m pytest -q                       # offline, no network, no cost
../.venv/Scripts/python -m evals.run                       # accuracy; keep "Wrong, but sure" at 0
../.venv/Scripts/python -m scripts.make_catalog            # rebuild data/ from made-up products
```

## Layout (Django-style apps)

- `app/main.py`: the project. It builds the app, mounts each app's `router` under `/api/v1`, and holds the health check.
- `app/core/`: shared by all apps (`config`, `exceptions`, `handlers`, `pagination`). It imports no app.
- `app/catalog/`: products and search (`/api/v1/products`).
- `app/quotes/`: reading requests and matching them (`/api/v1/quotes/...`).
- Each app has `models.py`, its logic modules, `deps.py` and `routes.py`. Only `routes.py` and `deps.py` import FastAPI.
- Apps import downwards only: `quotes` → `catalog` → `core`.
- `tests/` mirrors the apps; shared fixtures are in `tests/conftest.py`.

## Rules that are easy to miss

- All endpoints are under `/api/v1`. Raise `AppError` subclasses (`core/exceptions.py`); never `HTTPException` or a hand-built `JSONResponse`.
- Wrap another library's errors where you call it, as `quotes/llm.py` does with `AIUnavailable`.
- Every list endpoint takes `page: Paging` and returns `Page[T]` via `paginate()`.
- Routes get what they need from their app's `deps.py` (`catalog: Catalog`, `pipeline: Pipeline`); they never read `request.app.state`.
- Routes are plain `def`, because OpenAI and PDF reading block.
- Error messages are one sentence, safe to show a user. Never pass on OpenAI's message.
- New settings go in `Settings` (`app/core/config.py`) and in `.env.example`.
- Tests never call the real OpenAI API; use `fake_openai()`. Each endpoint gets tests for success and for each error code.

## Skills

- `run-backend`: start the API and check it with real requests.
- `add-endpoint`: add or change an endpoint, a list endpoint included.
- `add-eval-case`: turn a wrongly matched request into an eval case.
