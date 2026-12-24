import type { ReactNode } from "react";

import { Badge } from "./badge";
import styles from "./peek.module.css";

interface PeekProps {
  title: string;
  /** Shown as a badge next to the title. */
  label: string;
  /** Short facts, such as sizes. */
  facts: string[];
  /** Cut off after five lines. */
  text: string;
  footStart?: ReactNode;
  footEnd?: ReactNode;
}

/** Something at a glance, laid out for a HoverCard. */
export function Peek({ title, label, facts, text, footStart, footEnd }: PeekProps) {
  return (
    <div className={styles.peek}>
      <div className={styles.head}>
        <strong>{title}</strong>
        <Badge>{label}</Badge>
      </div>
      <ul className={styles.facts}>
        {facts.map((fact, i) => (
          <li key={i}>{fact}</li>
        ))}
      </ul>
      <p className={styles.text}>{text}</p>
      <div className={styles.foot}>
        <span>{footStart}</span>
        <span>{footEnd}</span>
      </div>
    </div>
  );
}
