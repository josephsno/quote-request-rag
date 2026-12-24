/**
 * What the quote screens share while the app is open: the request being written, and the
 * last answer. Kept in memory only, never in the URL or storage, because a request can hold a
 * customer's details. Refreshing the results screen therefore goes back to New quote.
 */
import { useSyncExternalStore } from "react";

import type { QuoteResponse } from "@/features/quotes/types";
import type { Decision, DecisionChanges } from "@/features/quotes/utils/quote-decisions";

export type RequestTab = "text" | "file";

export interface QuoteDraft {
  tab: RequestTab;
  text: string;
  file: File | null;
}

export interface QuoteResult {
  response: QuoteResponse;
  /** What the request was, for the page title: "pasted text" or the file name. */
  sourceLabel: string;
  /** The finished summary, so coming back to the results doesn't write it again. */
  summary?: string;
  /** What the person changed: products picked, quantities, items not sold. */
  decisions?: DecisionChanges;
}

interface QuoteSession {
  draft: QuoteDraft;
  result: QuoteResult | null;
}

const EMPTY_DRAFT: QuoteDraft = { tab: "text", text: "", file: null };

let session: QuoteSession = { draft: EMPTY_DRAFT, result: null };
const listeners = new Set<() => void>();

function update(next: Partial<QuoteSession>) {
  session = { ...session, ...next };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useQuoteSession(): QuoteSession {
  return useSyncExternalStore(subscribe, () => session);
}

export function saveDraft(draft: QuoteDraft): void {
  update({ draft });
}

export function saveResult(result: QuoteResult): void {
  update({ result });
}

/** Keeps a finished summary with the result it summarises. */
export function saveSummary(summary: string): void {
  if (session.result) update({ result: { ...session.result, summary } });
}

/** Changes the decision about one item, by its position in the response. Null undoes the choice. */
export function saveDecision(index: number, change: Partial<Decision> | null): void {
  if (!session.result) return;
  const { [index]: current, ...others } = session.result.decisions ?? {};
  let next: Partial<Decision> = { ...current, ...change };
  if (change === null)
    next = current && "quantity" in current ? { quantity: current.quantity } : {};
  const decisions = Object.keys(next).length > 0 ? { ...others, [index]: next } : others;
  update({ result: { ...session.result, decisions } });
}

/** Starts over: an empty form and no results. Tests call it between tests too. */
export function resetQuoteSession(): void {
  update({ draft: EMPTY_DRAFT, result: null });
}
