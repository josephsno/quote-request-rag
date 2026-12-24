import { Link } from "react-router";

import { Icon } from "@/components/ui/icon";

import styles from "./pagination.module.css";

interface PaginationProps {
  /** The page shown, counted from 1. */
  page: number;
  pageSize: number;
  /** How many items match in all: the API's `total`. */
  total: number;
  /** The link for a page, so each page has its own URL. */
  hrefFor: (page: number) => string;
}

/** Pages show at most this many numbers; the rest are reached with the arrows. */
const MAX_NUMBERS = 7;

/** "Showing 11–20 of 36", then page links. Shows nothing but the count when everything fits on one page. */
export function Pagination({ page, pageSize, total, hrefFor }: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  // A window of page numbers around the current one.
  const first = Math.max(
    1,
    Math.min(page - Math.floor(MAX_NUMBERS / 2), pageCount - MAX_NUMBERS + 1),
  );
  const numbers = Array.from({ length: Math.min(MAX_NUMBERS, pageCount) }, (_, i) => first + i);

  return (
    <nav className={styles.pagination} aria-label="Pages">
      <span className={styles.summary}>
        Showing{" "}
        <strong>
          {from}–{to}
        </strong>{" "}
        of <strong>{total}</strong>
      </span>
      {pageCount > 1 && (
        <div className={styles.pages}>
          {page > 1 ? (
            <Link to={hrefFor(page - 1)} aria-label="Previous page">
              <Icon name="chevronLeft" />
            </Link>
          ) : (
            <span className={styles.disabled} aria-hidden="true">
              <Icon name="chevronLeft" />
            </span>
          )}
          {numbers.map((n) => (
            <Link
              key={n}
              to={hrefFor(n)}
              aria-label={`Page ${n}`}
              aria-current={n === page ? "page" : undefined}
            >
              {n}
            </Link>
          ))}
          {page < pageCount ? (
            <Link to={hrefFor(page + 1)} aria-label="Next page">
              <Icon name="chevronRight" />
            </Link>
          ) : (
            <span className={styles.disabled} aria-hidden="true">
              <Icon name="chevronRight" />
            </span>
          )}
        </div>
      )}
    </nav>
  );
}
