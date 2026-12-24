import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/components/ui/icon-shapes";

import styles from "./empty-state.module.css";

interface EmptyStateProps {
  title: string;
  /** Shown in the circle above the title. */
  icon?: IconName;
  children?: ReactNode;
  /** A link or button that gets the person out of the empty state. */
  action?: ReactNode;
}

/** What a screen shows when there is nothing to list: no results, not found, not built yet. */
export function EmptyState({ title, icon = "missing", children, action }: EmptyStateProps) {
  return (
    <section className={styles.empty}>
      <div className={styles.icon} aria-hidden="true">
        <Icon name={icon} />
      </div>
      <h2 className={styles.title}>{title}</h2>
      {children && <div className={styles.body}>{children}</div>}
      {action}
    </section>
  );
}
