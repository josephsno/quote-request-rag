import { Badge } from "@/components/ui/badge";
import type { QuoteResponse } from "@/features/quotes/types";
import { countDecisions, type DecisionChanges } from "@/features/quotes/utils/quote-decisions";
import { formatLatency } from "@/features/quotes/utils/quote-rules";

import styles from "./quote-status.module.css";

interface QuoteStatusProps {
  response: QuoteResponse;
  decisions: DecisionChanges;
  /** The id of the text saying what is left to do, so Copy reply can point at it. */
  hintId: string;
}

/** One line above the items: where they stand after the person's changes, and what is left to do. */
export function QuoteStatus({ response, decisions, hintId }: QuoteStatusProps) {
  const { chosen, notSold, undecided } = countDecisions(response, decisions);
  return (
    <div className={styles.line} role="status">
      {undecided > 0 && (
        <Badge tone="review">
          {undecided} {undecided === 1 ? "needs" : "need"} review
        </Badge>
      )}
      {chosen > 0 && <Badge tone="matched">{chosen} matched</Badge>}
      {notSold > 0 && <Badge>{notSold} not sold</Badge>}
      <span id={hintId}>
        {undecided > 0
          ? "Pick a product or say we don't sell it, then copy the reply."
          : "Every item is settled. The reply is ready to copy."}
      </span>
      <span className={styles.time}>Matched in {formatLatency(response.latency_ms)}</span>
    </div>
  );
}
