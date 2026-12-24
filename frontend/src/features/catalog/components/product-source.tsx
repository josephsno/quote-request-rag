import { Icon } from "@/components/ui/icon";
import { PdfPageLink } from "@/components/ui/pdf-page-link";
import { CATALOG_PDF_URL } from "@/lib/catalog-pdf";

import styles from "./product-source.module.css";

/** The PDF the backend imports products from (catalog_path in backend/app/core/config.py). */
const CATALOG_DOCUMENT = "catalog.pdf";

/** Where a product came from: a link to its catalog page, or "Added in the app" when it has none. */
export function ProductSource({ page }: { page: number | null }) {
  if (page === null) {
    return (
      <span className={styles.app}>
        <Icon name="pencil" /> Added in the app
      </span>
    );
  }
  return <PdfPageLink url={CATALOG_PDF_URL} name={CATALOG_DOCUMENT} page={page} />;
}
