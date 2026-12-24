import type { QuoteResponse } from "@/features/quotes/types";
import { formatCost, formatLatency } from "@/features/quotes/utils/quote-rules";

import styles from "./quote-summary.module.css";

/** Four tiles above the results: items, matched, needs review, and how long it took and cost. */
export function QuoteSummary({ response }: { response: QuoteResponse }) {
  const review = response.items.filter((i) => i.status === "needs_review").length;
  const tiles = [
    { label: "Items", value: String(response.items.length), tone: "" },
    { label: "Matched", value: String(response.items.length - review), tone: styles.matched },
    { label: "Needs review", value: String(review), tone: styles.review },
    {
      label: `Time · ${formatCost(response)}`,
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
