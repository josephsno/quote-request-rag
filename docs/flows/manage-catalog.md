# Manage the catalog

## Goal

Someone who looks after the catalog browses products and adds, changes or removes them. The next quote uses each change straight away.

## User flow

```mermaid
flowchart LR
  C[Catalog<br/>filter by category or SKU] -->|open a row| D[Product]
  C -->|+ Add product| F[Add product]
  F -->|Save| D
  D -->|Edit| E[Edit product]
  E -->|Save: saved toast| D
  D -->|Delete| X{Confirm dialog}
  X -->|Delete: deleted toast| C
  X -->|Cancel| D
  F -->|sku_taken| F
  E -->|sku_taken| E
  D -->|not_found| NF[Not found<br/>link back to Catalog]
```

## System flow

The main path for a change (add, edit or delete looks the same):

```mermaid
sequenceDiagram
  actor U as Person
  participant W as Browser
  participant A as API /api/v1/products
  participant D as Database
  participant S as Catalog search
  U->>W: fills the form, presses Save
  W->>W: checks required fields and SKU format first
  W->>A: POST /products or PATCH /products/{id} (only changed fields)
  A->>D: check the SKU isn't used by another live product
  A->>D: insert or update the row (DELETE sets deleted_at instead)
  A->>S: rebuild the search from live products
  A-->>W: 201 / 200 Product (204 for DELETE)
  W-->>U: Product screen with a toast (Catalog after a delete)
```

If rebuilding the search fails (for example OpenAI is down while making embeddings), the change is still saved, the old search keeps answering, and `/api/v1/health` shows `"search_up_to_date": false` until the next change or restart.

## Steps

| # | Screen (app route) | Person does | API call | They see |
| --- | --- | --- | --- | --- |
| 1 | Catalog (`/catalog?category=&sku=&page=`) | filters, pages | `GET /api/v1/products?category=&sku=&limit=&offset=` | a table of products, with `total` and page links |
| 2 | Product (`/catalog/products/:id`) | opens a row | `GET /api/v1/products/{id}` | specs, description, source page, created and updated dates |
| 3 | Add product (`/catalog/new`) | fills SKU, name, category, specs, description; Save | `POST /api/v1/products` | the new product, with a "saved" toast |
| 4 | Edit product (`/catalog/products/:id/edit`) | changes fields; Save | `PATCH /api/v1/products/{id}` with only the changed fields | the product, with a "saved" toast |
| 5 | Product → confirm dialog | Delete, then confirms | `DELETE /api/v1/products/{id}` | the Catalog, with a "deleted" toast |

Products are always linked by `id`, never by SKU, because the SKU can be changed. Deleting is soft: the row stays in the database with `deleted_at` set and is hidden everywhere, and the SKU can be used again.

## Errors and edge cases

| When | `error.code` (status) | What the screen does |
| --- | --- | --- |
| A field is missing, too long, or the SKU has bad characters | `invalid_request` (422) | stays on the form; each message sits under its field (from `details`) |
| The SKU is used by another live product | `sku_taken` (409) | stays on the form; the error sits under SKU |
| The product was deleted meanwhile (open, edit or delete) | `not_found` (404) | the not-found state, with a link back to the Catalog |
| The id in the URL isn't a UUID | `invalid_request` (422) | the same not-found state |
| Anything else | `internal_error` (500) | a general error banner; the form keeps what was typed |
| No products match the filter | 200 with `items: []` | an empty state with a "clear filters" link |
| A page past the end (`?page=9`) | 200 with `items: []` | the empty state, with a link to page 1 |
| A product added in the app | 200 with `page: null` | the source says "added in the app" |

## Where it lives

- Frontend: `frontend/src/features/catalog/`
- Backend: [backend/app/catalog/](../../backend/app/catalog/) (routes, services, models, search)
- Tests: [backend/tests/catalog/](../../backend/tests/catalog/)
- Design: [catalog-list](../../frontend/designs/screens/catalog-list.html), [product-detail](../../frontend/designs/screens/product-detail.html), [product-form](../../frontend/designs/screens/product-form.html)
