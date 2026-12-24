import type { QuoteResponse } from "@/features/quotes/types";
import { countDecisions, type DecisionChanges } from "@/features/quotes/utils/quote-decisions";
import { formatLatency } from "@/features/quotes/utils/quote-rules";

import styles from "./quote-summary.module.css";

interface QuoteSummaryProps {
  response: QuoteResponse;
  decisions: DecisionChanges;
}

/** Tiles above the results: where the items stand after the person's changes, and the time taken. */
export function QuoteSummary({ response, decisions }: QuoteSummaryProps) {
  const { chosen, notSold, undecided } = countDecisions(response, decisions);
  const tiles = [
    { label: "Items", value: String(response.items.length), tone: "" },
    { label: "Matched", value: String(chosen), tone: styles.matched },
    { label: "Needs review", value: String(undecided), tone: styles.review },
    ...(notSold > 0 ? [{ label: "Not sold", value: String(notSold), tone: "" }] : []),
    {
      label: "Time",
      value: formatLatency(response.latency_ms),
      tone: "",
    },
  ];
  return (
    <dl className={styles.stats}>
      {tiles.map((tile) => (
        <div key={tile.label} className={`${styles.stat} ${tile.tone}`}>
          <dt className={styles.label}>{tile.label}</dt>
          <dd className={styles.value}>{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}
