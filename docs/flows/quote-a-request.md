# Quote a request

## Goal

A salesperson turns a customer's quote request (pasted text, a PDF or an email) into catalog products, with the catalog page each one came from, and checks anything the system wasn't sure about.

## User flow

```mermaid
flowchart LR
  N[New quote<br/>paste text or upload a file] -->|Find products| P[Processing]
  P --> R[Results<br/>needs-review items first]
  R -->|open a match| D[Product]
  R -->|New quote| N
  P -->|unreadable_file / file_too_large /<br/>request_too_long| N
  P -->|ai_unavailable: text kept,<br/>Try again| N
```

## System flow

```mermaid
sequenceDiagram
  actor U as Salesperson
  participant W as Browser
  participant A as API /api/v1/quotes
  participant L as OpenAI (optional)
  participant S as Catalog search
  U->>W: pastes text or drops a file
  W->>A: POST /quotes/text {text} or POST /quotes/file (multipart)
  A->>A: file: check size, read .txt / .pdf / .eml to text
  alt OpenAI key set
    A->>L: extract items (structured output)
  else offline
    A->>A: rule-based extraction
  end
  A->>S: one search per item: BM25 + embeddings, merged (RRF)
  S-->>A: top 3 matches, each with source page and missing specs
  A-->>W: 200 QuoteResponse {items[], mode, latency_ms, usage}
  W-->>U: results, needs_review first
```

An item is `matched` only when its best product is relevant (enough of the request's words, or a close enough embedding) **and** lacks none of the sizes asked for. Otherwise it is `needs_review`, and the matches are still shown as the closest options.

## Steps

| # | Screen (app route) | Person does | API call | They see |
| --- | --- | --- | --- | --- |
| 1 | New quote (`/quotes/new`) | pastes text, or drops a `.txt`, `.pdf` or `.eml` up to 5 MB | none | the text or the file name, and **Find products** |
| 2 | Processing | waits | `POST /api/v1/quotes/text` or `POST /api/v1/quotes/file` | a progress screen, skipped when the answer comes in under 400 ms |
| 3 | Results (`/quotes/result`) | reads the items | none | one card per item: quantity, status, top 3 matches with score, missing specs and source page |
| 4 | Product (`/catalog/products/:id`) | opens a match to check it | `GET /api/v1/products/{product_id}` | the product's specs and where it came from |

The results are held in memory, not in the URL. Refreshing `/quotes/result` goes back to New quote.

## Errors and edge cases

| When | `error.code` (status) | What the screen does |
| --- | --- | --- |
| The text is empty or over the limit | `invalid_request` (422) | stays on New quote; the message sits under the text box |
| The file is over 5 MB | `file_too_large` (413) | stays on New quote; the message sits on the drop zone |
| The file isn't `.txt`, `.pdf` or `.eml`, or a PDF has no text (a scan) | `unreadable_file` (422) | the same, with the server's message (for example "This PDF has no text. It may be a scan, which needs OCR.") |
| The file's text is over the limit | `request_too_long` (422) | the same |
| OpenAI fails or is down | `ai_unavailable` (502) | back to New quote with the text kept, and a **Try again** button |
| Anything else | `internal_error` (500) | a general error banner; the text is kept |
| No items found in the request | 200 with `items: []` | an empty state: "We couldn't find any products in this request." |
| An item is `needs_review` | 200 | the card is marked and comes first; it says the closest matches may be wrong |
| A match has `source.page: null` | 200 | says "added in the app" instead of a page number |
| The matched product was deleted since | `not_found` (404) on step 4 | the product's not-found state, with a link back to the results |

## Where it lives

- Frontend: `frontend/src/features/quotes/`
- Backend: [backend/app/quotes/](../../backend/app/quotes/) (routes, pipeline, readers, llm, offline), search in [backend/app/catalog/search.py](../../backend/app/catalog/search.py)
- Tests: [backend/tests/quotes/](../../backend/tests/quotes/), accuracy in [backend/evals/](../../backend/evals/)
- Design: [quote-new](../../frontend/designs/screens/quote-new.html), [quote-processing](../../frontend/designs/screens/quote-processing.html), [quote-results](../../frontend/designs/screens/quote-results.html)
