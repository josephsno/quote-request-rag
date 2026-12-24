import type { ReactNode } from "react";

import styles from "./band.module.css";

/**
 * The dark band at the top of a screen, as wide as the window. It reaches a little below its
 * content, so the first card overlaps it. Everything inside uses the dark tokens (tokens.css).
 */
export function Band({ children }: { children: ReactNode }) {
  return (
    <div className={styles.band} data-tone="dark">
      {children}
    </div>
  );
}
