import { describe, expect, it } from "vitest";

import type { ItemResult, Match, QuoteResponse } from "@/features/quotes/types";
import {
  matchesAreGuesses,
  allSizesMatch,
  checkFile,
  checkText,
  formatBytes,
  formatCost,
  orderItems,
  reviewReason,
  skuLines,
} from "@/features/quotes/utils/quote-rules";

const match = (sku: string, missing: string[] = []): Match => ({
  product_id: `id-${sku}`,
  sku,
  name: sku,
  score: 0.5,
  missing_specs: missing,
  source: { document: "catalog.pdf", page: 1, excerpt: "" },
});

const item = (
  description: string,
  status: ItemResult["status"],
  matches: Match[],
  quantity: number | null = 1,
): ItemResult => ({ description, status, matches, quantity });

const response = (items: ItemResult[]): QuoteResponse => ({
  mode: "offline",
  company: null,
  contact_email: null,
  needed_by: null,
  items,
  latency_ms: 12,
  usage: { input_tokens: 0, output_tokens: 0, embedding_tokens: 0, estimated_cost_usd: null },
});

describe("checking a request before sending it", () => {
  it("asks for text, and refuses text over the backend's limit", () => {
    expect(checkText("  \n")).toBe("Paste the customer's request first.");
    expect(checkText("x".repeat(20_001))).toMatch(/too long/);
    expect(checkText("5 x safety helmet")).toBeNull();
  });

  it("refuses other file types, files over 5 MB and empty files", () => {
    const file = (name: string, size: number) =>
      new File([new Uint8Array(size)], name, { type: "application/octet-stream" });
    expect(checkFile(file("order.docx", 10))).toBe("Only .pdf, .eml and .txt files are supported.");
    expect(checkFile(file("big.pdf", 5 * 1024 * 1024 + 1))).toBe("The file is larger than 5 MB.");
    expect(checkFile(file("empty.txt", 0))).toBe("This file is empty.");
    expect(checkFile(file("REQUEST.EML", 10))).toBeNull();
  });

  it("writes sizes for people", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(4 * 1024)).toBe("4 KB");
    expect(formatBytes(18 * 1024 * 1024)).toBe("18.0 MB");
  });
});

describe("results", () => {
  it("puts items that need review first, keeping the request's order otherwise", () => {
    const items = [
      item("a", "matched", []),
      item("b", "needs_review", []),
      item("c", "matched", []),
      item("d", "needs_review", []),
    ];
    expect(orderItems(items).map((i) => i.description)).toEqual(["b", "d", "a", "c"]);
  });

  it("explains why an item needs review", () => {
    expect(reviewReason(item("x", "needs_review", [])).title).toBe(
      "Nothing in the catalog matches.",
    );
    expect(reviewReason(item("x", "needs_review", [match("A", ["800 mm"])])).detail).toMatch(
      /lacks 800 mm/,
    );
    expect(reviewReason(item("x", "needs_review", [match("A")])).title).toBe(
      "Nothing in the catalog matches.",
    );
  });

  it("treats matches as guesses only when nothing relevant was found", () => {
    expect(matchesAreGuesses(item("x", "needs_review", [match("GEN-6")]))).toBe(true);
    // A relevant product that lacks a size is worth showing.
    expect(matchesAreGuesses(item("x", "needs_review", [match("A", ["800 mm"])]))).toBe(false);
    expect(matchesAreGuesses(item("x", "needs_review", []))).toBe(false);
    expect(matchesAreGuesses(item("x", "matched", [match("A")]))).toBe(false);
  });

  it("says all sizes match only when the request named sizes", () => {
    expect(allSizesMatch(item("x", "matched", [match("A"), match("B", ["100 l"])]))).toBe(true);
    expect(allSizesMatch(item("x", "matched", [match("A"), match("B")]))).toBe(false);
    expect(allSizesMatch(item("x", "matched", [match("A", ["100 l"])]))).toBe(false);
  });

  it("copies the best SKU of each matched item, with its quantity", () => {
    const quote = response([
      item("a", "matched", [match("HPT-2500S"), match("HPT-2500")], 2),
      item("b", "needs_review", [match("GEN-6")], 12),
      item("c", "matched", [match("HLM-WHT")], null),
    ]);
    expect(skuLines(quote)).toBe("2 x HPT-2500S\n1 x HLM-WHT");
  });

  it("shows the cost, or why there is none", () => {
    expect(formatCost(response([]))).toBe("$0");
    expect(
      formatCost({ ...response([]), usage: { ...response([]).usage, estimated_cost_usd: 0 } }),
    ).toBe("$0");
    const paid = response([]);
    paid.mode = "openai";
    paid.usage.estimated_cost_usd = 0.00042;
    expect(formatCost(paid)).toBe("$0.0004");
    paid.usage.estimated_cost_usd = null;
    expect(formatCost(paid)).toBe("cost unknown");
  });
});
