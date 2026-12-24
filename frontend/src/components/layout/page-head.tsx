import type { ReactNode } from "react";

import { Band } from "./band";
import styles from "./page-head.module.css";

interface PageHeadProps {
  title: string;
  /** Links above the title back to the parent screens, such as "Catalog / Lifting". */
  breadcrumb?: ReactNode;
  /** A line under the title, or extra details such as the SKU. */
  description?: ReactNode;
  /** Buttons on the right, such as "Add product". */
  actions?: ReactNode;
}

/** The top of every screen: where you are, the title, and the screen's main actions. */
export function PageHead({ title, breadcrumb, description, actions }: PageHeadProps) {
  return (
    <Band>
      {breadcrumb && (
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          {breadcrumb}
        </nav>
      )}
      <div className={styles.spread}>
        <div className={styles.titles}>
          <h1>{title}</h1>
          {description && <div className={styles.description}>{description}</div>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </Band>
  );
}
