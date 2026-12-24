import type { ReactNode } from "react";

import styles from "./badge.module.css";

/** matched, review and danger carry meaning: use them only for those states, and always with text. */
export type BadgeTone = "neutral" | "matched" | "review" | "danger" | "info" | "accent";

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
}

export function Badge({ tone = "neutral", children }: BadgeProps) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}
