import { describe, expect, it } from "vitest";

import type { ItemResult, Match, QuoteResponse } from "@/features/quotes/types";
import {
  countDecisions,
  parseQuantity,
  replyText,
  skuLines,
} from "@/features/quotes/utils/quote-decisions";

const match = (sku: string, missing: string[] = []): Match => ({
  product_id: `id-${sku}`,
  sku,
  name: `Name ${sku}`,
  score: 0.5,
  category: "Lifting",
  description: "",
  missing_specs: missing,
  source: { document: "catalog.pdf", page: 1, excerpt: "" },
});

const item = (
  description: string,
  status: ItemResult["status"],
  matches: Match[],
  quantity: number | null,
): ItemResult => ({ description, status, matches, quantity });

const QUOTE: QuoteResponse = {
  mode: "offline",
  company: null,
  contact_email: null,
  needed_by: "15 January",
  items: [
    item("truck", "matched", [match("HPT-2500S"), match("HPT-2500", ["800 mm"])], 2),
    item("office chairs", "needs_review", [match("GEN-6")], 12),
    item("helmet", "matched", [match("HLM-WHT")], null),
  ],
  unread_attachments: [],
  latency_ms: 12,
  usage: { input_tokens: 0, output_tokens: 0, embedding_tokens: 0, estimated_cost_usd: null },
};

describe("decisions", () => {
  it("starts with matched items chosen and the rest undecided", () => {
    expect(countDecisions(QUOTE, {})).toEqual({ chosen: 2, notSold: 0, undecided: 1 });
    expect(countDecisions(QUOTE, { 1: { choice: "not_sold" } })).toEqual({
      chosen: 2,
      notSold: 1,
      undecided: 0,
    });
  });

  it("copies the chosen SKU of each item, with its quantity", () => {
    expect(skuLines(QUOTE)).toBe("2 x HPT-2500S\n1 x HLM-WHT");
    expect(
      skuLines(QUOTE, {
        0: { choice: 1, quantity: 3 },
        1: { choice: 0 },
        2: { choice: "not_sold" },
      }),
    ).toBe("3 x HPT-2500\n12 x GEN-6");
  });

  it("reads whole quantities from 1, and nothing else", () => {
    expect(parseQuantity("12")).toBe(12);
    expect(parseQuantity(" 3a")).toBe(3);
    expect(parseQuantity("0")).toBeNull();
    expect(parseQuantity("")).toBeNull();
  });
});

describe("the reply", () => {
  it("lists what we offer and what we don't sell", () => {
    expect(replyText(QUOTE, { 1: { choice: "not_sold" } })).toBe(
      [
        "Hello,",
        "Thank you for your request.",
        "We can offer:\n- 2 x Name HPT-2500S (HPT-2500S)\n- Name HLM-WHT (HLM-WHT). Please tell us how many you need.",
        "Sorry, we don't sell:\n- office chairs",
        "We have noted that you need this by 15 January.",
        "Kind regards",
      ].join("\n\n"),
    );
  });

  it("tells the customer when a product lacks a size they asked for", () => {
    expect(replyText(QUOTE, { 0: { choice: 1 } })).toContain(
      "- 2 x Name HPT-2500 (HPT-2500)\n  Please note: this differs from the 800 mm you asked for.",
    );
  });
});
