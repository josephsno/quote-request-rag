import styles from "./product-source.module.css";

/** The PDF the backend imports products from (catalog_path in backend/app/core/config.py). */
const CATALOG_DOCUMENT = "catalog.pdf";

/** Where a product came from: its catalog page, or "Added in the app" when it has none. */
export function ProductSource({ page }: { page: number | null }) {
  if (page === null) {
    return <span className={`${styles.source} ${styles.app}`}>✎ Added in the app</span>;
  }
  return (
    <span className={styles.source}>
      <span aria-hidden="true">📄</span>
      <span className={styles.doc}>{CATALOG_DOCUMENT}</span> · page {page}
    </span>
  );
}
