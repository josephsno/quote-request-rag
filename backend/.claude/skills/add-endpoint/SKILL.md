---
name: add-endpoint
description: Add or change an HTTP endpoint in the quote-request backend following the project's conventions (URLs under /api/v1, the shared error format, Page[T] pagination for lists, the Pipeline dependency, tests for each error code). Use for any new route, list endpoint, filter or error code.
---

# Add an endpoint

Read `../docs/CONVENTIONS.md` first. This is the checklist for applying it.

## 1. Design the URL

- Under `/api/v1`, a plural noun: `/products`, `/products/{product_id}`. One item is always found by its UUID `id`; business keys such as a SKU are list filters (`?sku=`). No verbs, no trailing slash, lowercase with hyphens.
- Filters and paging are `snake_case` query parameters.
- Write the line you would put in the README (`GET /api/v1/products?category=Lifting`) before coding.

## 2. Put it in the right file

- **Which app owns it?** Products and search belong to `app/catalog/`; quote requests to `app/quotes/`. A new feature that fits neither gets a new app folder (`__init__.py` with a docstring naming its URLs and dependencies, `models.py` if it stores data, `schemas.py`, `services.py`, `deps.py`, `routes.py`, `tests/<app>/`), and one line in the router loop in `app/main.py`.
- The route goes in that app's `routes.py`, whose docstring's first line lists its URLs. It uses `router = APIRouter(prefix="/<resource>", tags=["<resource>"])`.
- The logic goes in the app's logic modules (`search.py`, `pipeline.py` and so on), which never import FastAPI. The route only translates HTTP to a call.
- Database tables go in the app's `models.py` and subclass `Model` from `app/core/models.py` (it gives `id`, timestamps and soft delete). Make unique columns unique among live rows (`uq_products_live_sku` shows how). A `DELETE` route calls `soft_delete()`; API shapes in `schemas.py` (one for input, such as `ProductCreate`, one for output, such as `Product`). Set `extra="forbid"` on input shapes.
- Reading and writing tables happens only in the app's `services.py`, one `with database.session()` per method, returning schemas. The route calls one service method.
- A list from the database: the service takes `limit` and `offset` and returns `(items, total)`; the route returns `page_of(items, total, page)`.
- What the route needs from startup comes through the app's `deps.py`, never `request.app.state`.
- Imports only go downwards: `quotes` → `catalog` → `core`. If two apps need the same thing, move it to `core`.

## 3. Write the route

```python
@router.get("", response_model=Page[Thing], responses=responses(422))
def list_things(pipeline: Pipeline, page: Paging, kind: str | None = None) -> Page[Thing]:
    things = sorted(..., key=...)          # filter, then a fixed order
    return paginate(things, page)


@router.get("/{thing_id}", response_model=Thing, responses=responses(404, 422))
def get_thing(thing_id: uuid.UUID, pipeline: Pipeline) -> Thing:
    ...
    raise NotFound(f"No thing has the id {thing_id}.")
```

- Plain `def`, not `async def`.
- Any list returns `Page[T]` through `Paging` and `paginate`.
- For errors, raise `NotFound`, `PayloadTooLarge`, `Unprocessable` (`app/core/exceptions.py`), or a new `AppError` subclass in the app that owns it. A new code goes in the codes table in `docs/CONVENTIONS.md`. Never rename an existing code.
- When calling another library, catch its errors there and raise an `AppError` subclass (see `AIUnavailable` in `app/quotes/llm.py`).
- Messages are one sentence, safe to show a user.
- A new setting goes in `Settings` and `.env.example`.

## 4. Test it

In `tests/<app>/test_<resource>_api.py`, using `client`, `assert_error`, `API` from `tests/conftest.py`:

- one test for success that checks the body, not just the status
- one `assert_error(response, status, code)` for each error the route can return
- for lists: page sizes, `total`, the order, and bad `limit`/`offset` values

Run `../.venv/Scripts/python -m pytest -q` from `backend/`. For anything that touches matching, also run `python -m evals.run` and check "Wrong, but sure" is still 0.

## 5. Check it running, then document it

Use the `run-backend` skill and `curl` the new route. Update the API table in `README.md`.
