import type { ReactNode } from "react";
import { Link, NavLink } from "react-router";

import styles from "./app-shell.module.css";

interface AppShellProps {
  children: ReactNode;
  /** Shown at the right of the header, such as the API status. */
  headerEnd?: ReactNode;
}

/** The frame around every screen: brand, the two main sections, and the page. */
export function AppShell({ children, headerEnd }: AppShellProps) {
  return (
    <>
      <header className={styles.header}>
        <div className={styles.inner}>
          <Link to="/" className={styles.brand}>
            <span className={styles.mark} aria-hidden="true">
              QM
            </span>
            Quote Matcher
          </Link>
          <nav className={styles.nav} aria-label="Main">
            <NavLink to="/quotes/new">New quote</NavLink>
            <NavLink to="/catalog">Catalog</NavLink>
          </nav>
          {headerEnd && <div className={styles.end}>{headerEnd}</div>}
        </div>
      </header>
      <main className={styles.main}>{children}</main>
    </>
  );
}
