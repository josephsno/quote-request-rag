import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { SummaryState } from "@/features/quotes/hooks/use-quote-summary";
import type { QuoteResponse } from "@/features/quotes/types";
import { useTypewriter } from "@/hooks/use-typewriter";

import styles from "./ai-summary.module.css";

interface AiSummaryProps extends SummaryState {
  mode: QuoteResponse["mode"];
  /** The person changed the results since, so the text may no longer be right. */
  outdated: boolean;
  onStop: () => void;
  onRetry: () => void;
  onCopy: (text: string) => void;
}

/**
 * A chat-style summary at the top of the results, typed out as it is written. Text that
 * arrives in a burst is still shown at a typing pace; a summary that was already finished
 * when the screen opened is shown at once. The text is plain: rendered as text, never as
 * HTML or markdown.
 */
export function AiSummary({
  mode,
  outdated,
  status,
  text,
  error,
  onStop,
  onRetry,
  onCopy,
}: AiSummaryProps) {
  const [finishedOnOpen] = useState(status === "done");
  const shown = useTypewriter(text, finishedOnOpen || status === "stopped");
  const ai = mode === "openai";
  // Still "writing" while the typing catches up with what has arrived.
  const writing = status === "writing" || (status === "done" && shown.length < text.length);
  const waiting = writing && shown === "";

  return (
    <section
      className={`${styles.box} ${status === "failed" ? styles.failed : ""}`}
      aria-label="Summary"
      aria-busy={writing}
    >
      <div className={styles.avatar} aria-hidden="true">
        {ai ? "AI" : <Icon name="lines" />}
      </div>
      <div className={styles.main}>
        <div className={styles.head}>
          <span className={styles.who}>Summary</span>
          <span className={styles.meta}>
            {writing
              ? "Writing…"
              : outdated
                ? "Written before your changes below"
                : ai
                  ? "Written by AI from the results below · check before sending"
                  : "Written from the results without AI"}
          </span>
          <div className={styles.actions}>
            {status === "writing" && !waiting && (
              <Button variant="ghost" size="sm" onClick={onStop}>
                Stop
              </Button>
            )}
            {status === "done" && !writing && (
              <Button variant="ghost" size="sm" onClick={() => onCopy(text)}>
                Copy
              </Button>
            )}
            {(status === "failed" || status === "stopped") && (
              <Button variant="ghost" size="sm" onClick={onRetry}>
                {status === "failed" ? "Try again" : "Write it again"}
              </Button>
            )}
          </div>
        </div>
        <p className={`${styles.text} ${waiting ? styles.waiting : ""}`}>
          {waiting ? "Reading the results" : shown}
          {writing && <span className={styles.caret} aria-hidden="true" />}
        </p>
        {status === "failed" && (
          <p className={styles.foot}>
            {error?.message ?? "The summary couldn't be finished."} The results below are complete.
          </p>
        )}
        {status === "stopped" && <p className={styles.foot}>Stopped.</p>}
        <span className="visually-hidden" role="status">
          {status === "done" && !writing ? "Summary written." : ""}
        </span>
      </div>
    </section>
  );
}
