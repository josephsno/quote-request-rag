/**
 * What the quote screens share: the request being written, and the last answer. A copy is kept
 * in the browser tab (sessionStorage), so a refresh loses nothing. Never put it in the URL or
 * localStorage: a request can hold a customer's details, so it should go when the tab does.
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

/** Change the number when QuoteResult changes shape, so an older copy is ignored, not misread. */
const STORAGE_KEY = "quote-session:1";

/** What this tab kept, or an empty session when there is nothing, or nothing readable. */
function readTab(): QuoteSession {
  try {
    const kept = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<QuoteSession>;
    return {
      draft: { ...EMPTY_DRAFT, ...kept.draft },
      result: Array.isArray(kept.result?.response?.items) ? kept.result : null,
    };
  } catch {
    return { draft: EMPTY_DRAFT, result: null };
  }
}

function writeTab({ draft, result }: QuoteSession) {
  try {
    if (!result && !draft.text) {
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }
    // A chosen file can't be kept: browsers don't let a page open it again by itself.
    const kept: QuoteSession = { draft: { ...draft, file: null }, result };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
  } catch {
    // Storage is full or blocked. The app still works; only a refresh would lose the quote.
  }
}

let session = readTab();
const listeners = new Set<() => void>();

function update(next: Partial<QuoteSession>) {
  session = { ...session, ...next };
  writeTab(session);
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

/** Reads the session from the tab again, as a refresh does. For tests. */
export function reloadQuoteSession(): void {
  session = readTab();
}
