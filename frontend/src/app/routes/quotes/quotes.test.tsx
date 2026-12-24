import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { renderApp } from "@/app/render-app";
import { makeProduct } from "@/app/routes/catalog/fake-catalog-api";
import { reloadQuoteSession, resetQuoteSession } from "@/features/quotes/stores/quote-session";
import { SAMPLES } from "@/features/quotes/utils/samples";
import type { ItemResult, Match, QuoteResponse } from "@/features/quotes/types";
import {
  controlledEventStream,
  errorResponse,
  eventStreamResponse,
  jsonResponse,
  mockFetch,
  type SentEvent,
} from "@/testing/fetch";

const HEALTH = { status: "ok", mode: "offline", products: 36, search_up_to_date: true };

const match = (sku: string, name: string, page: number | null, missing: string[] = []): Match => ({
  product_id: `01a2a558-0000-7000-8000-${sku.length.toString().padStart(12, "0")}`,
  sku,
  name,
  score: 0.03,
  category: "Lifting",
  description: `All about ${name}.`,
  missing_specs: missing,
  source: { document: page === null ? null : "catalog.pdf", page, excerpt: `Specs of ${name}` },
});

const TRUCKS: ItemResult = {
  description: "hand pallet truck 2500 kg, fork length 800 mm",
  quantity: 2,
  status: "matched",
  matches: [
    match("HPT-2500S", "Short Fork Hand Pallet Truck", 1),
    match("HPT-2500", "Hand Pallet Truck 2500", 1, ["800 mm"]),
  ],
};
const CHAIRS: ItemResult = {
  description: "ergonomic office chairs",
  quantity: 12,
  status: "needs_review",
  matches: [match("GEN-6", "Diesel Generator 6 kW", 5)],
};
const PRESS: ItemResult = {
  description: "workshop press",
  quantity: null,
  status: "matched",
  matches: [match("PRS-20", "Hydraulic Workshop Press", null)],
};

const ANSWER: QuoteResponse = {
  mode: "offline",
  company: "Example Garage Ltd",
  contact_email: "buyer@example.com",
  needed_by: "15 January",
  items: [TRUCKS, CHAIRS, PRESS],
  unread_attachments: [],
  latency_ms: 12,
  usage: { input_tokens: 0, output_tokens: 0, embedding_tokens: 0, estimated_cost_usd: null },
};

const SUMMARY = "Example Garage Ltd wants 3 products by 15 January. The chairs need a check.";

/** The summary as the API streams it: a word per event, then done. */
function summaryEvents(text = SUMMARY): SentEvent[] {
  return [
    ...(text.match(/\s*\S+/g) ?? []).map((piece): SentEvent => ["delta", { text: piece }]),
    [
      "done",
      { usage: { input_tokens: 0, output_tokens: 0, embedding_tokens: 0, estimated_cost_usd: 0 } },
    ],
  ];
}

let summaryAnswer: () => Response = () => eventStreamResponse(summaryEvents());
let summaryCalls: string[] = [];
let productCalls: string[] = [];

/**
 * Answers /health, /quotes/summary (with `summaryAnswer`), and the quote endpoints with
 * `answers` (one per call; the last one repeats).
 */
function fakeQuoteApi(...answers: (() => Response | Promise<Response>)[]) {
  const calls: { path: string; body: BodyInit | null | undefined }[] = [];
  const fetchMock = mockFetch((url, init) => {
    const path = new URL(url, "http://app.test").pathname;
    if (path === "/api/v1/health") return jsonResponse(HEALTH);
    if (path === "/api/v1/quotes/summary") {
      summaryCalls.push(String(init?.body));
      return summaryAnswer();
    }
    if (path.startsWith("/api/v1/products/")) {
      productCalls.push(path);
      return jsonResponse({ ...makeProduct(1), id: path.split("/").at(-1) });
    }
    calls.push({ path, body: init?.body });
    const answer = answers[Math.min(calls.length, answers.length) - 1];
    return answer ? answer() : jsonResponse(ANSWER);
  });
  return { calls, fetchMock };
}

async function pasteAndSend(text: string) {
  const box = await screen.findByLabelText("Customer request");
  await userEvent.click(box);
  await userEvent.paste(text);
  await userEvent.click(screen.getByRole("button", { name: "Find products" }));
}

beforeEach(() => {
  resetQuoteSession();
  summaryAnswer = () => eventStreamResponse(summaryEvents());
  summaryCalls = [];
  productCalls = [];
});

describe("new quote", () => {
  it("sends pasted text and opens the results", async () => {
    const { calls } = fakeQuoteApi(() => jsonResponse(ANSWER));
    const router = renderApp("/quotes/new");

    await pasteAndSend("2 x hand pallet truck 2500 kg");

    expect(
      await screen.findByRole("heading", { name: "3 products requested" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/quotes/result");
    expect(calls).toEqual([
      { path: "/api/v1/quotes/text", body: '{"text":"2 x hand pallet truck 2500 kg"}' },
    ]);
  });

  it("asks for text before sending anything", async () => {
    const { calls } = fakeQuoteApi();
    renderApp("/quotes/new");
    await screen.findByLabelText("Customer request");

    await userEvent.click(screen.getByRole("button", { name: "Find products" }));

    expect(screen.getByText("Paste the customer's request first.")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it("fills the form with a sample request", async () => {
    fakeQuoteApi();
    renderApp("/quotes/new");

    await userEvent.click(await screen.findByRole("button", { name: "Vague wording" }));

    expect(screen.getByLabelText("Customer request")).toHaveValue(SAMPLES.vague.text);
  });

  it("keeps the text and offers Try again when the AI service fails", async () => {
    const { calls } = fakeQuoteApi(
      () => errorResponse(502, "ai_unavailable", "The AI service failed. Please try again."),
      () => jsonResponse(ANSWER),
    );
    renderApp("/quotes/new");

    await pasteAndSend("5 x safety helmet");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The AI service failed. Please try again.");
    expect(alert).toHaveTextContent("Your request is still here. Nothing was lost.");
    expect(screen.getByLabelText("Customer request")).toHaveValue("5 x safety helmet");

    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "3 products requested" }),
    ).toBeInTheDocument();
    expect(calls).toHaveLength(2);
  });

  it("shows the progress steps when the answer is slow", async () => {
    fakeQuoteApi(
      () => new Promise((resolve) => setTimeout(() => resolve(jsonResponse(ANSWER)), 1200)),
    );
    renderApp("/quotes/new");

    await pasteAndSend("5 x safety helmet");

    expect(
      await screen.findByRole("heading", { name: "Matching your request…" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Working on it")).toBeInTheDocument();
    expect(screen.getByText("Reading the request")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "3 products requested" }, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it("goes straight to the results when the answer is quick", async () => {
    fakeQuoteApi(() => jsonResponse(ANSWER));
    renderApp("/quotes/new");

    await pasteAndSend("5 x safety helmet");

    expect(
      await screen.findByRole("heading", { name: "3 products requested" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Working on it")).not.toBeInTheDocument();
  });
});

describe("uploading a file", () => {
  async function openFileTab() {
    await userEvent.click(await screen.findByRole("tab", { name: "Upload file" }));
  }

  it("sends the file as a form upload", async () => {
    const { calls } = fakeQuoteApi(() => jsonResponse(ANSWER));
    renderApp("/quotes/new");
    await openFileTab();

    const file = new File(["5 x safety helmet"], "request.txt", { type: "text/plain" });
    await userEvent.upload(screen.getByLabelText("Request file"), file);
    expect(screen.getByText("request.txt")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Find products" }));

    expect(
      await screen.findByRole("heading", { name: "3 products requested" }),
    ).toBeInTheDocument();
    expect(calls[0]?.path).toBe("/api/v1/quotes/file");
    expect((calls[0]?.body as FormData).get("file")).toBeInstanceOf(File);
  });

  it("refuses a file type the API can't read, without uploading it", async () => {
    const { calls } = fakeQuoteApi();
    renderApp("/quotes/new");
    await openFileTab();

    const file = new File(["x"], "order.docx");
    await userEvent.upload(screen.getByLabelText("Request file"), file, { applyAccept: false });

    expect(screen.getByText("Only .pdf, .eml and .txt files are supported.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Find products" }));
    expect(calls).toHaveLength(0);
  });

  it("shows the API's reason when it can't read the file", async () => {
    fakeQuoteApi(() =>
      errorResponse(
        422,
        "unreadable_file",
        "This PDF has no text. It may be a scan, which needs OCR.",
      ),
    );
    renderApp("/quotes/new");
    await openFileTab();

    await userEvent.upload(
      screen.getByLabelText("Request file"),
      new File(["%PDF-1.4"], "scan.pdf", { type: "application/pdf" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Find products" }));

    expect(
      await screen.findByText("This PDF has no text. It may be a scan, which needs OCR."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose another file" })).toBeInTheDocument();
  });

  it("asks for a file before sending", async () => {
    fakeQuoteApi();
    renderApp("/quotes/new");
    await openFileTab();

    await userEvent.click(screen.getByRole("button", { name: "Find products" }));

    expect(screen.getByText("Choose a file first.")).toBeInTheDocument();
  });
});

describe("results", () => {
  async function showResults(answer: QuoteResponse = ANSWER) {
    fakeQuoteApi(() => jsonResponse(answer));
    const router = renderApp("/quotes/new");
    await pasteAndSend("the request");
    await screen.findByRole("heading", { name: /requested|No products found/ });
    return router;
  }

  it("lists items that need review first, and says why", async () => {
    await showResults();

    const items = screen.getAllByRole("article");
    expect(items.map((a) => a.getAttribute("aria-label"))).toEqual([
      "ergonomic office chairs: needs review",
      "hand pallet truck 2500 kg, fork length 800 mm: matched",
      "workshop press: matched",
    ]);
    expect(screen.getByText("1 needs review")).toBeInTheDocument();
    expect(within(items[0]!).getByText("Nothing in the catalog matches.")).toBeInTheDocument();
  });

  it("hides unrelated guesses until asked, and keeps sizes-only misses visible", async () => {
    const lacking: ItemResult = {
      ...TRUCKS,
      status: "needs_review",
      matches: [TRUCKS.matches[1]!],
    };
    await showResults({ ...ANSWER, items: [CHAIRS, lacking] });

    const chairs = screen.getByRole("article", { name: /office chairs/ });
    expect(within(chairs).queryByText("Diesel Generator 6 kW")).not.toBeInTheDocument();
    const reveal = within(chairs).getByRole("button", { name: "Show the closest anyway" });
    expect(reveal).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(reveal);
    expect(within(chairs).getByText("Diesel Generator 6 kW")).toBeInTheDocument();
    expect(within(chairs).getByText("These are probably wrong.")).toBeInTheDocument();

    await userEvent.click(within(chairs).getByRole("button", { name: "Hide them" }));
    expect(within(chairs).queryByText("Diesel Generator 6 kW")).not.toBeInTheDocument();

    const trucks = screen.getByRole("article", { name: /hand pallet truck/ });
    expect(within(trucks).getByText("Hand Pallet Truck 2500")).toBeInTheDocument();
    expect(
      within(trucks).queryByRole("button", { name: /closest anyway/ }),
    ).not.toBeInTheDocument();
  });

  it("shows who asked, the totals, and that matching was offline", async () => {
    await showResults();

    expect(screen.getByText("buyer@example.com")).toBeInTheDocument();
    expect(screen.getByText(/Example Garage Ltd/, { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("15 January")).toBeInTheDocument();
    expect(screen.getByText("2 matched")).toBeInTheDocument();
    expect(screen.getByText("Matched in 12 ms")).toBeInTheDocument();
    expect(screen.getByText("Offline mode.")).toBeInTheDocument();
  });

  it("shows each match's source, missing sizes and a link to the product", async () => {
    await showResults();

    const trucks = screen.getByRole("article", { name: /hand pallet truck/ });
    expect(within(trucks).getByText("All sizes match")).toBeInTheDocument();
    expect(within(trucks).getByText("Lacks")).toBeInTheDocument();
    expect(within(trucks).getByText("800 mm")).toBeInTheDocument();
    const sources = within(trucks).getAllByRole("link", { name: "catalog.pdf · page 1" });
    expect(sources.map((a) => a.getAttribute("href"))).toEqual(
      Array(2).fill("/api/v1/products/catalog-pdf#page=1"),
    );
    expect(
      within(trucks).getByRole("link", { name: "View Short Fork Hand Pallet Truck" }),
    ).toHaveAttribute("href", `/catalog/products/${TRUCKS.matches[0]!.product_id}`);

    const press = screen.getByRole("article", { name: /workshop press/ });
    expect(within(press).getByText("Added in the app, not in the catalog PDF")).toBeInTheDocument();
    expect(within(press).getByText("No quantity given")).toBeInTheDocument();
  });

  it("shows a match at a glance while its name is hovered", async () => {
    await showResults();
    const trucks = screen.getByRole("article", { name: /hand pallet truck/ });
    const name = within(trucks).getByRole("link", { name: "Hand Pallet Truck 2500" });

    await userEvent.hover(name);

    const card = await screen.findByRole("tooltip");
    expect(card).toHaveTextContent("All about Hand Pallet Truck 2500.");
    expect(card).toHaveTextContent("Catalog page 1");
    expect(card).toHaveTextContent("Lacks 800 mm");
    expect(name).toHaveAttribute("href", `/catalog/products/${TRUCKS.matches[1]!.product_id}`);
  });

  it("loads a match's product when the mouse reaches it, so it opens at once", async () => {
    await showResults();
    const trucks = screen.getByRole("article", { name: /hand pallet truck/ });
    const name = within(trucks).getByRole("link", { name: "Hand Pallet Truck 2500" });
    expect(productCalls).toEqual([]);

    await userEvent.hover(name);
    await waitFor(() =>
      expect(productCalls).toEqual([`/api/v1/products/${TRUCKS.matches[1]!.product_id}`]),
    );
    await userEvent.click(name);

    expect(screen.getByRole("heading", { name: "Product 1" })).toBeInTheDocument();
  });

  it("copies the best SKU of each matched item, with its quantity", async () => {
    const user = userEvent.setup();
    await showResults();

    await user.click(screen.getByRole("button", { name: "Copy SKUs" }));

    expect(await navigator.clipboard.readText()).toBe("2 x HPT-2500S\n1 x PRS-20");
    expect(await screen.findByText("Copied 2 SKUs.")).toBeInTheDocument();
  });

  it("lets the person settle every item, then copy a reply", async () => {
    const user = userEvent.setup();
    const router = await showResults();
    const reply = () => screen.getByRole("button", { name: "Copy reply" });
    expect(reply()).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "We don't sell ergonomic office chairs" }));
    expect(
      screen.getByRole("article", { name: "ergonomic office chairs: not sold" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("1 needs review")).not.toBeInTheDocument();
    expect(screen.getByText("1 not sold")).toBeInTheDocument();
    expect(screen.getByText(/Every item is settled/)).toBeInTheDocument();
    expect(reply()).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Use Hand Pallet Truck 2500" }));
    const quantity = screen.getByLabelText("Quantity of workshop press");
    await user.type(quantity, "4");
    expect(screen.queryByText("No quantity given")).not.toBeInTheDocument();

    // The changes survive a visit to the catalog.
    await router.navigate("/catalog");
    await router.navigate("/quotes/result");
    expect(await screen.findByLabelText("Quantity of workshop press")).toHaveValue("4");

    await user.click(reply());
    const copied = await navigator.clipboard.readText();
    expect(copied).toContain(
      "- 2 x Hand Pallet Truck 2500 (HPT-2500)\n  Please note: this differs from the 800 mm you asked for.\n- 4 x Hydraulic Workshop Press (PRS-20)",
    );
    expect(copied).toContain("Sorry, we don't sell:\n- ergonomic office chairs");
    expect(await screen.findByText("Copied the reply.")).toBeInTheDocument();
    expect(await screen.findByText("Written before your changes below")).toBeInTheDocument();
    expect(summaryCalls).toHaveLength(1);
  });

  it("can undo a choice, keeping the quantity", async () => {
    await showResults();
    await userEvent.type(screen.getByLabelText("Quantity of workshop press"), "4");
    await userEvent.click(screen.getByRole("button", { name: "We don't sell workshop press" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Undo the choice for workshop press" }),
    );

    expect(screen.getByRole("article", { name: "workshop press: matched" })).toBeInTheDocument();
    expect(screen.getByLabelText("Quantity of workshop press")).toHaveValue("4");
  });

  it("names attachments that couldn't be read", async () => {
    await showResults({ ...ANSWER, unread_attachments: ["scan.pdf"] });
    expect(screen.getByText("We couldn't read scan.pdf.")).toBeInTheDocument();
  });

  it("names unread attachments when no products were found", async () => {
    await showResults({ ...ANSWER, items: [], unread_attachments: ["a.pdf", "b.pdf"] });
    expect(screen.getByText("We couldn't read a.pdf, b.pdf.")).toBeInTheDocument();
  });

  it("says when the request held no products", async () => {
    await showResults({ ...ANSWER, items: [] });

    expect(
      screen.getByRole("heading", { name: "We couldn't find any products in this request" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Edit the request" }));
    expect(await screen.findByLabelText("Customer request")).toHaveValue("the request");
  });

  /** What a browser refresh does: the screen and memory go, only the tab's storage stays. */
  function refresh(path: string) {
    cleanup();
    reloadQuoteSession();
    return renderApp(path);
  }

  it("keeps the results, the choices and the summary after a refresh", async () => {
    await showResults();
    await screen.findByText(SUMMARY);
    await userEvent.click(
      screen.getByRole("button", { name: "We don't sell ergonomic office chairs" }),
    );

    const router = refresh("/quotes/result");

    expect(
      await screen.findByRole("article", { name: "ergonomic office chairs: not sold" }),
    ).toBeInTheDocument();
    expect(screen.getByText(SUMMARY)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/quotes/result");
    expect(summaryCalls).toHaveLength(1); // kept, not written (and paid for) again
  });

  it("offers the way back to the results from the home page", async () => {
    const router = await showResults();
    await userEvent.click(screen.getByRole("link", { name: "Quote Matcher" }));
    await userEvent.click(await screen.findByRole("link", { name: "Back to your results" }));
    expect(router.state.location.pathname).toBe("/quotes/result");
  });

  it("keeps a half-written request after a refresh", async () => {
    fakeQuoteApi();
    renderApp("/quotes/new");
    await userEvent.type(await screen.findByLabelText("Customer request"), "2 x pallet truck");

    refresh("/quotes/new");

    expect(await screen.findByLabelText("Customer request")).toHaveValue("2 x pallet truck");
  });

  it("starts empty when what the tab kept can't be read", async () => {
    fakeQuoteApi();
    sessionStorage.setItem("quote-session:1", "{not json");

    const router = refresh("/quotes/result");

    expect(await screen.findByLabelText("Customer request")).toHaveValue("");
    expect(router.state.location.pathname).toBe("/quotes/new");
  });

  it("forgets the customer's request after New quote", async () => {
    await showResults();
    await userEvent.click(screen.getByRole("button", { name: "New quote" }));
    expect(sessionStorage).toHaveLength(0);
  });

  it("starts over with New quote", async () => {
    const router = await showResults();

    await userEvent.click(screen.getByRole("button", { name: "New quote" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/quotes/new"));
    expect(await screen.findByLabelText("Customer request")).toHaveValue("");
  });
});

describe("summary", () => {
  async function showResults(answer: QuoteResponse = ANSWER) {
    fakeQuoteApi(() => jsonResponse(answer));
    const router = renderApp("/quotes/new");
    await pasteAndSend("the request");
    await screen.findByRole("heading", { name: /requested/ });
    return router;
  }

  const summaryBox = () => screen.getByRole("region", { name: "Summary" });

  it("writes the summary at the top as it streams in, with the cards already there", async () => {
    const stream = controlledEventStream();
    summaryAnswer = () => stream.response;
    await showResults();

    expect(within(summaryBox()).getByText("Reading the results")).toBeInTheDocument();
    expect(summaryBox()).toHaveAttribute("aria-busy", "true");
    expect(screen.getAllByRole("article")).toHaveLength(3);

    stream.send(["delta", { text: "Example Garage" }]);
    stream.send(["delta", { text: " Ltd wants" }]);
    expect(await within(summaryBox()).findByText("Example Garage Ltd wants")).toBeInTheDocument();
    expect(within(summaryBox()).getByText("Writing…")).toBeInTheDocument();

    stream.send(["delta", { text: " 3 products." }]);
    stream.send(["done", { usage: {} }]);
    stream.end();
    expect(
      await within(summaryBox()).findByText("Example Garage Ltd wants 3 products."),
    ).toBeInTheDocument();
    expect(summaryBox()).toHaveAttribute("aria-busy", "false");
    expect(screen.getByText("Summary written.")).toBeInTheDocument();
  });

  it("sends only what a summary needs: each item's best product", async () => {
    await showResults();
    await within(summaryBox()).findByText(SUMMARY);

    expect(JSON.parse(summaryCalls[0]!)).toEqual({
      company: "Example Garage Ltd",
      needed_by: "15 January",
      items: [
        {
          description: TRUCKS.description,
          quantity: 2,
          status: "matched",
          best: { sku: "HPT-2500S", name: "Short Fork Hand Pallet Truck", missing_specs: [] },
        },
        {
          description: "ergonomic office chairs",
          quantity: 12,
          status: "needs_review",
          best: { sku: "GEN-6", name: "Diesel Generator 6 kW", missing_specs: [] },
        },
        {
          description: "workshop press",
          quantity: null,
          status: "matched",
          best: { sku: "PRS-20", name: "Hydraulic Workshop Press", missing_specs: [] },
        },
      ],
    });
  });

  it("says who wrote it, and copies it when done", async () => {
    const user = userEvent.setup();
    await showResults({ ...ANSWER, mode: "openai" });
    await within(summaryBox()).findByText(SUMMARY);

    expect(
      within(summaryBox()).getByText("Written by AI from the results below · check before sending"),
    ).toBeInTheDocument();
    await user.click(within(summaryBox()).getByRole("button", { name: "Copy" }));
    expect(await navigator.clipboard.readText()).toBe(SUMMARY);
    expect(await screen.findByText("Copied the summary.")).toBeInTheDocument();
  });

  it("says when it was written without AI", async () => {
    await showResults();
    await within(summaryBox()).findByText(SUMMARY);
    expect(
      within(summaryBox()).getByText("Written from the results without AI"),
    ).toBeInTheDocument();
  });

  it("keeps what was written when it fails, and can try again", async () => {
    summaryAnswer = () =>
      eventStreamResponse([
        ["delta", { text: "Example Garage" }],
        [
          "error",
          { error: { code: "ai_unavailable", message: "The AI service failed.", details: [] } },
        ],
      ]);
    await showResults();

    expect(
      await within(summaryBox()).findByText(
        "The AI service failed. The results below are complete.",
      ),
    ).toBeInTheDocument();
    expect(within(summaryBox()).getByText("Example Garage")).toBeInTheDocument();

    summaryAnswer = () => eventStreamResponse(summaryEvents());
    await userEvent.click(within(summaryBox()).getByRole("button", { name: "Try again" }));
    expect(await within(summaryBox()).findByText(SUMMARY)).toBeInTheDocument();
    expect(summaryCalls).toHaveLength(2);
  });

  it("can be stopped part way, and written again", async () => {
    const stream = controlledEventStream();
    summaryAnswer = () => stream.response;
    await showResults();
    stream.send(["delta", { text: "Example Garage" }]);
    await within(summaryBox()).findByText("Example Garage");

    await userEvent.click(within(summaryBox()).getByRole("button", { name: "Stop" }));
    expect(within(summaryBox()).getByText("Stopped.")).toBeInTheDocument();
    expect(within(summaryBox()).getByText("Example Garage")).toBeInTheDocument();

    summaryAnswer = () => eventStreamResponse(summaryEvents());
    await userEvent.click(within(summaryBox()).getByRole("button", { name: "Write it again" }));
    expect(await within(summaryBox()).findByText(SUMMARY)).toBeInTheDocument();
  });

  it("isn't written again when coming back to the results", async () => {
    const router = await showResults();
    await within(summaryBox()).findByText(SUMMARY);

    await router.navigate("/catalog");
    await router.navigate("/quotes/result");

    expect(
      await within(await screen.findByRole("region", { name: "Summary" })).findByText(SUMMARY),
    ).toBeInTheDocument();
    expect(summaryCalls).toHaveLength(1);
  });
});
