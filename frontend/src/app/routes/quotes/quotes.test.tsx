import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { renderApp } from "@/app/render-app";
import { resetQuoteSession } from "@/features/quotes/stores/quote-session";
import { SAMPLES } from "@/features/quotes/utils/samples";
import type { ItemResult, Match, QuoteResponse } from "@/features/quotes/types";
import { errorResponse, jsonResponse, mockFetch } from "@/testing/fetch";

const HEALTH = { status: "ok", mode: "offline", products: 36, search_up_to_date: true };

const match = (sku: string, name: string, page: number | null, missing: string[] = []): Match => ({
  product_id: `01a2a558-0000-7000-8000-${sku.length.toString().padStart(12, "0")}`,
  sku,
  name,
  score: 0.03,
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
  latency_ms: 12,
  usage: { input_tokens: 0, output_tokens: 0, embedding_tokens: 0, estimated_cost_usd: null },
};

/** Answers /health, and the quote endpoints with `quote` (a response, or one per call). */
function fakeQuoteApi(...answers: (() => Response | Promise<Response>)[]) {
  const calls: { path: string; body: BodyInit | null | undefined }[] = [];
  const fetchMock = mockFetch((url, init) => {
    const path = new URL(url, "http://app.test").pathname;
    if (path === "/api/v1/health") return jsonResponse(HEALTH);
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
    expect(screen.getByText("1 item needs a person to check it.")).toBeInTheDocument();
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
    expect(screen.getByText(/Example Garage Ltd/)).toBeInTheDocument();
    expect(screen.getByText("15 January")).toBeInTheDocument();
    const label = screen.getAllByText("Needs review").find((el) => el.tagName === "DT");
    expect(label?.nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Offline mode.")).toBeInTheDocument();
  });

  it("shows each match's source, missing sizes and a link to the product", async () => {
    await showResults();

    const trucks = screen.getByRole("article", { name: /hand pallet truck/ });
    expect(within(trucks).getByText("All sizes match")).toBeInTheDocument();
    expect(within(trucks).getByText("Lacks")).toBeInTheDocument();
    expect(within(trucks).getByText("800 mm")).toBeInTheDocument();
    expect(within(trucks).getAllByText("catalog.pdf")).toHaveLength(2);
    expect(
      within(trucks).getByRole("link", { name: "View Short Fork Hand Pallet Truck" }),
    ).toHaveAttribute("href", `/catalog/products/${TRUCKS.matches[0]!.product_id}`);

    const press = screen.getByRole("article", { name: /workshop press/ });
    expect(
      within(press).getByText("✎ Added in the app, not in the catalog PDF"),
    ).toBeInTheDocument();
    expect(within(press).getByText("No quantity given")).toBeInTheDocument();
  });

  it("copies the best SKU of each matched item, with its quantity", async () => {
    const user = userEvent.setup();
    await showResults();

    await user.click(screen.getByRole("button", { name: "Copy SKUs" }));

    expect(await navigator.clipboard.readText()).toBe("2 x HPT-2500S\n1 x PRS-20");
    expect(await screen.findByText("✓ Copied 2 SKUs.")).toBeInTheDocument();
  });

  it("says when the request held no products", async () => {
    await showResults({ ...ANSWER, items: [] });

    expect(
      screen.getByRole("heading", { name: "We couldn't find any products in this request" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Edit the request" }));
    expect(await screen.findByLabelText("Customer request")).toHaveValue("the request");
  });

  it("starts over with New quote", async () => {
    const router = await showResults();

    await userEvent.click(screen.getByRole("button", { name: "New quote" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/quotes/new"));
    expect(await screen.findByLabelText("Customer request")).toHaveValue("");
  });
});
