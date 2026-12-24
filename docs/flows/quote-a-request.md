# Quote a request

## Goal

A salesperson turns a customer's quote request (pasted text, a PDF or an email) into catalog products, with the catalog page each one came from, settles anything the system wasn't sure about, and copies a reply to the customer.

## User flow

```mermaid
flowchart LR
  N[New quote<br/>paste text or upload a file] -->|Find products| P[Processing]
  P --> R[Results<br/>needs-review items first]
  R -->|meanwhile| M[Summary at the top<br/>typed out as it streams]
  R -->|pick a product, change a quantity,<br/>or We don't sell this| R
  R -->|every item settled: Copy reply| E[Reply on the clipboard]
  R -->|press a source page| K[Catalog PDF<br/>beside the results]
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
  A-->>W: 200 QuoteResponse {items[], unread_attachments[], mode, latency_ms, usage}
  W-->>U: results, needs_review first
  W->>A: POST /quotes/summary {company, needed_by, items[] with best match}
  alt OpenAI key set
    A->>L: write a summary (streamed)
    L-->>A: tokens
  else offline
    A->>A: fixed sentences from the results
  end
  A-->>W: text/event-stream: delta, delta, ..., done
  W-->>U: summary typed out above the cards
```

An item is `matched` only when its best product is relevant (enough of the request's words, or a close enough embedding) **and** lacks none of the sizes asked for. Otherwise it is `needs_review`, and the matches are still shown as the closest options.

## Steps

| # | Screen (app route) | Person does | API call | They see |
| --- | --- | --- | --- | --- |
| 0 | Home (`/`) | Start a quote, or Back to your results when there are some | `GET /api/v1/products/categories` | what the app does, and a link with a photo to each catalog category (left out if they can't be loaded) |
| 1 | New quote (`/quotes/new`) | pastes text, drops or browses for a `.txt`, `.pdf` or `.eml` up to 5 MB, or picks a sample | none | the text with a character count, or the file's name and size, and **Find products** |
| 2 | Processing | waits | `POST /api/v1/quotes/text` or `POST /api/v1/quotes/file` | after 400 ms, a progress screen with four steps; a quicker answer skips it |
| 3 | Results (`/quotes/result`) | reads the items | none | who asked and by when, one status line (how many need review, are matched or not sold, what is left to do, and the time taken; no time on a phone), then one card per item: quantity, status, top 3 matches with excerpt, "All sizes match" or the sizes it lacks, and source page. **Copy SKUs** copies one `qty x SKU` line per item with a chosen product (1 when no quantity is known). |
| 3b | Results, top | reads the summary, copies it | `POST /api/v1/quotes/summary` (server-sent events) | "Reading the results", then the summary typed out with a caret, **Stop** while writing, **Copy** when done. With a key it is written by the model ("Written by AI from the results below · check before sending"); offline, by fixed rules ("Written from the results without AI"). The cards below can be used meanwhile. |
| 3c | Results | settles each item: **Use this one** on another match, a new quantity, or **We don't sell this**; **Undo** takes a choice back and keeps the quantity | none | the badge becomes "Chosen" or "Not sold", and the status line follows. A matched item starts with its best product chosen; one that needs review starts undecided. |
| 3d | Results | presses **Copy reply** (off until every item is settled) | none | a plain-text reply on the clipboard: what we offer, what we don't sell, and the date the customer gave. It says when a product lacks a size that was asked for, asks for a missing quantity, and never promises a price, stock or delivery. |
| 3e | Results | rests the mouse on a match's name, or reaches it with Tab | none: each match carries it | a small bubble card: category, specs, description, catalog page and the sizes it lacks. Moving away, scrolling or Escape hides it. Pressing the name opens the product. |
| 3f | Results | presses a match's source, such as "catalog.pdf · page 1" | `GET /api/v1/products/catalog-pdf` (opened by the browser at `#page=1`) | the catalog page in a panel at the right, with the results still usable. **Close**, Escape or leaving the screen shuts it. On a phone, or in a browser that can't show PDFs in a page, it opens in a new tab. |
| 4 | Product (`/catalog/products/:id`) | opens a match to check it | `GET /api/v1/products/{product_id}` | the product's specs and where it came from. The request starts when the mouse or keyboard reaches a match, so the page is often ready when opened; until then, grey bars |

The summary is sent only the results (each item's best product), never the raw request. A finished summary is kept with the results, so coming back to them shows it without writing it again. It isn't rewritten after the person changes an item; it then says "Written before your changes below".

The request, the results and the person's changes are kept in the browser tab (`sessionStorage`), never in the URL or on the server: going to the catalog and back, or refreshing, keeps them. Closing the tab clears them, unless the browser reopens that tab. A chosen file isn't kept after a refresh and has to be chosen again. `/quotes/result` with nothing kept, such as in a new tab, goes to New quote. **New quote** clears them all.

The screen checks the text and the file before sending (empty, too long, wrong type, over 5 MB, empty file), with the same limits as the API, so those never reach the server.

## Errors and edge cases

| When | `error.code` (status) | What the screen does |
| --- | --- | --- |
| The text is empty or over the limit | `invalid_request` (422) | stays on New quote; the message sits under the text box |
| The file is over 5 MB | `file_too_large` (413) | stays on New quote; the message sits on the drop zone |
| The file isn't `.txt`, `.pdf` or `.eml`, or a PDF has no text (a scan) | `unreadable_file` (422) | the same, with the server's message (for example "This PDF has no text. It may be a scan, which needs OCR.") |
| An email's only content is a PDF that can't be read, or it has no text at all | `unreadable_file` (422) | the same |
| An email has readable text, but a PDF attached to it can't be read | 200 with `unread_attachments: ["scan.pdf"]` | the results, with a banner: "We couldn't read scan.pdf. It may be a scan. Open it yourself and check for more products." |
| An email has only an HTML body | 200 | nothing special: its visible text is read, with each table row on one line |
| The file's text is over the limit | `request_too_long` (422) | the same |
| OpenAI fails or is down | `ai_unavailable` (502) | a banner: "The AI service failed. Please try again." The request is kept, with **Try again** |
| The API can't be reached | `network_error` (from the client, status 0) | a banner with the message and **Try again**; the text is kept |
| Anything else | `internal_error` (500) | the same banner: "The request couldn't be matched.", with the message |
| No items found in the request | 200 with `items: []` | "No products found", with **Edit the request** back to the kept text |
| An item is `needs_review` | 200 | the card is marked and comes first, and the status line counts them; the card says why. Its SKU isn't copied, and **Copy reply** is off, until the person picks a product or says we don't sell it. |
| ... because the best match lacks a size asked for | 200 | "The closest product doesn't have every size asked for", naming the sizes; the matches are shown, since one may still do |
| ... because nothing relevant was found (its best match lacks no size) | 200 | "Nothing in the catalog matches." The matches are only guesses, so they are hidden behind **Show the closest anyway** (and **Hide them**) |
| The summary can't start (OpenAI fails before the first word) | `ai_unavailable` (502) | the summary box: "The AI service failed. Please try again. The results below are complete.", with **Try again**; the cards are unaffected |
| The summary breaks part way | `error` event with `ai_unavailable`, or the stream is cut (`network_error`) | the same, keeping what was written |
| The person presses **Stop** | none | "Stopped.", keeping what was written, with **Write it again** |
| Matching ran offline | 200 with `mode: "offline"` | an info banner: keywords only, so other wording can be missed |
| A match has `source.page: null` | 200 | "Added in the app, not in the catalog PDF" instead of a page number |
| The catalog PDF is no longer on the server | `not_found` (404) | the panel or tab shows the API's plain error, since the browser opens the file itself |
| The matched product was deleted since | `not_found` (404) on step 4 | the product's not-found screen, with **Back to the catalog**; the browser's back button returns to the results, which are still there |

## Where it lives

- Frontend: screens in [frontend/src/app/routes/quotes/](../../frontend/src/app/routes/quotes/), the rest in [frontend/src/features/quotes/](../../frontend/src/features/quotes/) (api, components, the in-memory session store, rules and samples)
- Backend: [backend/app/quotes/](../../backend/app/quotes/) (routes, pipeline, readers, llm, offline), search in [backend/app/catalog/search.py](../../backend/app/catalog/search.py)
- Tests: [backend/tests/quotes/](../../backend/tests/quotes/), accuracy in [backend/evals/](../../backend/evals/), screens in [quotes.test.tsx](../../frontend/src/app/routes/quotes/quotes.test.tsx)
- Decisions and the reply: [quote-decisions.ts](../../frontend/src/features/quotes/utils/quote-decisions.ts)
- Summary: [backend/app/quotes/summary.py](../../backend/app/quotes/summary.py) (offline sentences), `stream_summary` in [llm.py](../../backend/app/quotes/llm.py); on the screen, [ai-summary.tsx](../../frontend/src/features/quotes/components/ai-summary.tsx) and [use-quote-summary.ts](../../frontend/src/features/quotes/hooks/use-quote-summary.ts)
- Design: [quote-new](../../frontend/designs/screens/quote-new.html), [quote-processing](../../frontend/designs/screens/quote-processing.html), [quote-results](../../frontend/designs/screens/quote-results.html)
