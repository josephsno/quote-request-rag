import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";

import styles from "./alert.module.css";

interface AlertProps {
  tone: "danger" | "review" | "info";
  title?: string;
  children?: ReactNode;
  /** A button or link at the end, such as "Try again". */
  action?: ReactNode;
}

const ICONS = { danger: "exclamation", review: "exclamation", info: "info" } as const;

/** A message across the page. Errors are announced to screen readers straight away. */
export function Alert({ tone, title, children, action }: AlertProps) {
  return (
    <div
      className={`${styles.alert} ${styles[tone]}`}
      role={tone === "danger" ? "alert" : "status"}
    >
      <div className={styles.icon} aria-hidden="true">
        <Icon name={ICONS[tone]} />
      </div>
      <div className={styles.body}>
        {title && <span className={styles.title}>{title} </span>}
        {children}
      </div>
      {action}
    </div>
  );
}
