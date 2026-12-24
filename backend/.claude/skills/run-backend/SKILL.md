---
name: run-backend
description: Start the quote-request backend API and drive it with real requests (health, a sample quote upload, the product list). Use when asked to run, start or check the backend, or to confirm a backend change works in the running app rather than only in tests.
---

# Run the backend

Windows, Git Bash. **Every command runs from `backend/`.** The venv lives one level up, at the repo root (`../.venv`).

1. If `../.venv` is missing, create it:
   `python -m venv ../.venv && ../.venv/Scripts/python -m pip install -r requirements.txt`
2. If `.env` is missing, copy `.env.example` to it. With an empty `OPENAI_API_KEY` the app runs in offline mode, which is fine for checking routes.
3. Start the server **in the background**:
   `../.venv/Scripts/python -m uvicorn app.main:app --reload --port 8000`
4. Wait for it, then drive it:

```bash
for i in $(seq 1 30); do curl -s http://127.0.0.1:8000/api/v1/health && break; sleep 1; done
curl -s -F "file=@data/requests/request.eml" http://127.0.0.1:8000/api/v1/quotes/file
curl -s "http://127.0.0.1:8000/api/v1/products?limit=5"
curl -s "http://127.0.0.1:8000/api/v1/products?sku=HPT-2500"   # one product; its id is for /products/{id}
curl -s http://127.0.0.1:8000/api/v1/products/01a2a556-0000-7000-8000-000000000000   # {"error": {"code": "not_found", ...}}
```

Expected: health shows `"products": 36`. The sample email gives 4 items; the office chairs are `needs_review`, because the catalog doesn't sell chairs.

5. Hit the route your change touched and read the body, not just the status.
6. When done, stop the server by its task id. The interactive docs are at http://127.0.0.1:8000/docs.

If the key in `.env` changes, restart the server: `--reload` only watches code.
