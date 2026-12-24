import { useEffect, useRef, useState } from "react";

import { streamSummary } from "@/features/quotes/api/stream-summary";
import { saveSummary, type QuoteResult } from "@/features/quotes/stores/quote-session";
import { ApiError } from "@/lib/api-client";

export type SummaryStatus = "writing" | "done" | "stopped" | "failed";

export interface SummaryState {
  status: SummaryStatus;
  /** What has been written so far, or all of it once done. */
  text: string;
  error: ApiError | null;
}

/**
 * Writes the summary of `result`, piece by piece, as the API streams it. A finished summary
 * is kept with the result, so coming back to the results shows it without writing it again.
 */
export function useQuoteSummary(result: QuoteResult) {
  const [state, setState] = useState<SummaryState>(() =>
    result.summary === undefined
      ? { status: "writing", text: "", error: null }
      : { status: "done", text: result.summary, error: null },
  );
  const [attempt, setAttempt] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const writing = state.status === "writing";
  const { response } = result;

  useEffect(() => {
    if (!writing) return;
    const abort = new AbortController();
    controller.current = abort;
    let text = "";
    streamSummary(
      response,
      (piece) => {
        text += piece;
        setState({ status: "writing", text, error: null });
      },
      abort.signal,
    )
      .then(() => {
        setState({ status: "done", text, error: null });
        saveSummary(text);
      })
      .catch((error: unknown) => {
        if (abort.signal.aborted) return; // stopped, or the screen was left
        setState({ status: "failed", text, error: error instanceof ApiError ? error : null });
      });
    return () => abort.abort();
  }, [writing, attempt, response]);

  return {
    ...state,
    /** Stops writing, keeping what was written. */
    stop() {
      controller.current?.abort();
      setState((current) => ({ ...current, status: "stopped" }));
    },
    /** Writes it again from the start. */
    retry() {
      setState({ status: "writing", text: "", error: null });
      setAttempt((n) => n + 1);
    },
  };
}
