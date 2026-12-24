/**
 * Rules for quote requests and answers that don't depend on React: the backend's limits,
 * checked before sending, and how results are ordered, explained and copied.
 */
import type { ItemResult, QuoteResponse } from "@/features/quotes/types";

/** The backend's limits (backend/app/core/config.py). */
export const MAX_TEXT_CHARS = 20_000;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const FILE_TYPES = [".pdf", ".eml", ".txt"];

/** The problem with pasted text, worded like the backend's messages, or null if it can be sent. */
export function checkText(text: string): string | null {
  if (!text.trim()) return "Paste the customer's request first.";
  if (text.length > MAX_TEXT_CHARS)
    return `The request is too long. Keep it to ${MAX_TEXT_CHARS.toLocaleString()} characters.`;
  return null;
}

/** The problem with a file, or null if it can be sent. A large file is never uploaded. */
export function checkFile(file: File): string | null {
  if (!FILE_TYPES.some((type) => file.name.toLowerCase().endsWith(type)))
    return "Only .pdf, .eml and .txt files are supported.";
  if (file.size > MAX_FILE_BYTES) return "The file is larger than 5 MB.";
  if (file.size === 0) return "This file is empty.";
  return null;
}

/** "4 KB", "1.2 MB" */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Items that need review first, since they need work; the rest keep the request's order. */
export function orderItems(items: ItemResult[]): ItemResult[] {
  return [
    ...items.filter((i) => i.status === "needs_review"),
    ...items.filter((i) => i.status === "matched"),
  ];
}

/**
 * Whether the item's matches are only guesses: the API found nothing relevant, so its
 * closest products are probably unrelated (office chairs → a generator). The screen hides
 * them behind "Show the closest anyway". A relevant product that lacks a size is not a guess.
 */
export function matchesAreGuesses(item: ItemResult): boolean {
  const best = item.matches[0];
  return item.status === "needs_review" && best !== undefined && best.missing_specs.length === 0;
}

/** Why an item needs review, in words a salesperson can act on. */
export function reviewReason(item: ItemResult): { title: string; detail: string } {
  const best = item.matches[0];
  if (!best) {
    return {
      title: "Nothing in the catalog matches.",
      detail: "Check whether we sell this under another name.",
    };
  }
  if (best.missing_specs.length > 0) {
    return {
      title: "The closest product doesn't have every size asked for.",
      detail: `It lacks ${best.missing_specs.join(", ")}. Check whether it will do, or look in the catalog.`,
    };
  }
  return {
    title: "Nothing in the catalog matches.",
    detail: "We may not sell this. Check whether we sell it under another name.",
  };
}

/**
 * Whether to say "All sizes match" on the best match. Only when the request named sizes,
 * which shows as another match lacking some; otherwise there was nothing to check.
 */
export function allSizesMatch(item: ItemResult): boolean {
  const [best, ...others] = item.matches;
  return Boolean(
    best && best.missing_specs.length === 0 && others.some((m) => m.missing_specs.length),
  );
}

/** The best SKU of each matched item with its quantity, one per line, ready to paste. */
export function skuLines(response: QuoteResponse): string {
  return response.items
    .filter((item) => item.status === "matched" && item.matches[0])
    .map((item) => `${item.quantity ?? 1} x ${item.matches[0]!.sku}`)
    .join("\n");
}

/** "2.1 s" or "40 ms" */
export function formatLatency(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

/** "$0.0004", or how the cost is unknown. */
export function formatCost(response: QuoteResponse): string {
  const cost = response.usage.estimated_cost_usd;
  if (cost === 0) return "$0";
  if (cost !== null) return `$${cost < 0.01 ? cost.toFixed(4) : cost.toFixed(2)}`;
  return response.mode === "offline" ? "$0" : "cost unknown";
}
