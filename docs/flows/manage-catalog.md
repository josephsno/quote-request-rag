# Manage the catalog

## Goal

Someone who looks after the catalog browses products and adds, changes or removes them. The next quote uses each change straight away.

## User flow

```mermaid
flowchart LR
  C[Catalog<br/>filter by category, or search] -->|open a row| D[Product]
  C -->|Add product| F[Add product<br/>a bubble over the list]
  F -->|Cancel, ×, Escape| C
  F -->|Save| D
  C -->|Edit in a row's menu| E[Edit product<br/>a bubble over the screen]
  D -->|Edit| E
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
  A->>A: update the copy of the products in memory
  A->>S: rebuild the search from that copy
  A-->>W: 201 / 200 Product (204 for DELETE)
  W-->>U: Product screen with a toast (Catalog after a delete)
```

Reading (the list, categories and one product) uses the copy in memory and never waits for the database. The copy is loaded when the backend starts.

If rebuilding the search fails (for example OpenAI is down while making embeddings), the change is still saved, the old search keeps answering, and `/api/v1/health` shows `"search_up_to_date": false` until the next change or restart.

## Steps

| # | Screen (app route) | Person does | API call | They see |
| --- | --- | --- | --- | --- |
| 1 | Catalog (`/catalog?category=&q=&page=`) | picks a category chip, types a name, part of a SKU or a size (sent 300 ms after typing stops), pages | `GET /api/v1/products?category=&q=&limit=10&offset=` and `GET /api/v1/products/categories` for the chips | a table of 10 products, "Showing 11–20 of 36" and page links |
| 1b | Catalog | rests the mouse on a product's name, or reaches it with Tab | none: the list already has it | a small bubble card: specs, description, catalog page and when it changed. Moving away, scrolling or Escape hides it. Touch screens have no hover; there, tapping the name opens the product. |
| 2 | Product (`/catalog/products/:id`) | opens a row | `GET /api/v1/products/{id}` | an example photo of its category, specs, description, created and updated dates, and its page of the catalog PDF beside them (only the link on a phone, or in a browser that can't show PDFs). From the catalog, what the list had shows at once while the request runs; otherwise grey bars do |
| 2a | Product | scrolls down | `GET /api/v1/products?category=…&limit=5` | "More in …": up to four other products from the category, and **See all** |
| 2b | Catalog or Product | presses a source, such as "catalog.pdf · page 4" | `GET /api/v1/products/catalog-pdf` (opened by the browser at `#page=4`) | the catalog page in a panel at the right; a new tab on a phone |
| 3 | Add product (an overlay on the Catalog; the URL stays `/catalog`) | fills SKU, name, category (suggested from the categories), specs, description; Add product | `POST /api/v1/products` | the new product, with an "added" toast |
| 4 | Edit product (an overlay on the Catalog or the Product; the URL stays the same) | changes fields; Save changes (off until something changed) | `PATCH /api/v1/products/{id}` with only the changed fields | the product, with a "Changes saved." toast |
| 5 | Product, or Delete in a row's menu → confirm dialog | Delete, then Delete product (Escape or Cancel closes it) | `DELETE /api/v1/products/{id}` | the Catalog, with a "deleted" toast |

On the Catalog, each row's Edit and Delete are in a menu behind its three dots. The arrow keys move through it; Escape or a click elsewhere closes it.

The Add and Edit modals pop in like a bubble (without the animation if the person's system asks for less motion) over the screen they were opened from, which keeps its URL, filters and page. Once something is typed, Escape and a click outside only make them wobble, so a half-filled form isn't lost by accident; Cancel and × still close them.

After every change the app asks `GET /api/v1/health` again; if `search_up_to_date` is false, the catalog and product screens say the change is saved but quotes may not see it yet.

The search finds products with every word typed somewhere in the SKU, name, category or specs, in any order or case. "pallets" also finds "pallet". It looks for the words themselves, not their meaning, as quotes do.

Products are always linked by `id`, never by SKU, because the SKU can be changed. Deleting is soft: the row stays in the database with `deleted_at` set and is hidden everywhere, and the SKU can be used again.

## Errors and edge cases

| When | `error.code` (status) | What the screen does |
| --- | --- | --- |
| A field is missing, too long, or the SKU has bad characters | none: the browser checks the backend's rules first | nothing is sent; each message sits under its field and the first one gets focus |
| The API still refuses a field | `invalid_request` (422) | stays on the form; each message sits under its field (`details[].field`, such as `body.sku`) |
| The SKU is used by another live product | `sku_taken` (409) | stays on the form; the error sits under SKU with a **View it** link to that product (found with `?sku=`); it goes away once the SKU is changed |
| The product was deleted meanwhile (open or delete) | `not_found` (404) | the not-found state, with a link back to the Catalog |
| The product was deleted while it was being edited | `not_found` (404) | over the Catalog: "Not saved. This product has been deleted since you opened it.", and it goes from the list; over the Product: the not-found state |
| The id in the URL isn't a UUID | `invalid_request` (422) | the same not-found state |
| Anything else, or the server can't be reached | `internal_error` (500), `network_error` | a "Not saved." banner above the form, which keeps what was typed; a list or product that can't load shows the message with **Try again** |
| Deleting fails | any | the dialog stays open and shows the message |
| Nothing matches the search | 200 with `items: []` | "Nothing matches …" (and the category, if one is picked), with **Clear search** and **Add this product** |
| No products in the category | 200 with `items: []` | an empty state with **Show all categories** |
| The catalog is empty | 200 with `items: []` | "The catalog is empty", with **Add product** |
| A page past the end (`?page=9`) | 200 with `items: []` | "There is no page 9", with a link to page 1 |
| The catalog PDF is no longer on the server | `not_found` (404) | the panel or tab shows the API's plain error, since the browser opens the file itself |
| The similar products can't be loaded, or there are none | any, or 200 | the section is left out; the product itself still shows |
| A category has no photo (one someone made up) | none | a box icon in its place |
| A product added in the app | 200 with `page: null` | the source says "added in the app", and there is no PDF page |

## Where it lives

- Frontend: [frontend/src/features/catalog/](../../frontend/src/features/catalog/) (API calls, form rules, components); the screens in [frontend/src/app/routes/catalog/](../../frontend/src/app/routes/catalog/)
- Backend: [backend/app/catalog/](../../backend/app/catalog/) (routes, services, models, search)
- Tests: [backend/tests/catalog/](../../backend/tests/catalog/); [catalog.test.tsx](../../frontend/src/app/routes/catalog/catalog.test.tsx) drives the screens against an in-memory fake of the API, and [product-rules.test.ts](../../frontend/src/features/catalog/utils/product-rules.test.ts)
- Design: [catalog-list](../../frontend/designs/screens/catalog-list.html), [product-detail](../../frontend/designs/screens/product-detail.html), [product-form](../../frontend/designs/screens/product-form.html)
