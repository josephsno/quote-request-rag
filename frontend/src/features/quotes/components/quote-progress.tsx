import { useEffect, useState } from "react";

import { Card, CardBody } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";

import styles from "./quote-progress.module.css";

/**
 * The API answers in one response, with no progress events, so the steps move on a timer.
 * The last step waits for the answer: a step is never shown as done before it could be.
 */
export const STEP_MS = 800;

interface QuoteProgressProps {
  /** A file has to be read before anything else; pasted text doesn't. */
  fromFile: boolean;
}

/** What New quote turns into while a slow request runs: grey results and the steps so far. */
export function QuoteProgress({ fromFile }: QuoteProgressProps) {
  const steps = [
    fromFile ? "Reading the file" : "Reading the request",
    "Picking out the products asked for",
    "Searching the catalog",
    "Ranking and checking sizes",
  ];
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (current >= steps.length - 1) return;
    const timer = setTimeout(() => setCurrent((c) => c + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [current, steps.length]);

  return (
    <div className={styles.layout}>
      <div className={styles.items} aria-busy="true" aria-label="Results, loading">
        <div className={styles.stats}>
          {[0, 1, 2, 3].map((i) => (
            <div className={styles.stat} key={i}>
              <Skeleton width="40%" />
              <Skeleton width="70%" />
            </div>
          ))}
        </div>
        {[55, 45, 50].map((width) => (
          <div className={styles.item} key={width}>
            <Skeleton width={`${width}%`} />
            <Skeleton width="30%" />
            <Skeleton width="70%" />
          </div>
        ))}
      </div>
      <Card className={styles.aside}>
        <CardBody>
          <h2>Working on it</h2>
          <ol className={styles.steps} aria-live="polite">
            {steps.map((step, i) => (
              <li
                key={step}
                className={`${styles.step} ${i < current ? styles.done : i === current ? styles.active : ""}`}
                aria-current={i === current ? "step" : undefined}
              >
                <span className={styles.dot} aria-hidden="true">
                  {i < current && <Icon name="check" />}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <p className={styles.note}>Usually a few seconds. Offline mode is almost instant.</p>
        </CardBody>
      </Card>
    </div>
  );
}
