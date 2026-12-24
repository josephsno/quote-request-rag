import { Card, CardBody } from "@/components/ui/card";
import { PdfPagePreview } from "@/components/ui/pdf-page-preview";
import { CategoryPhoto } from "@/features/catalog/components/category-photo";
import { ProductSource } from "@/features/catalog/components/product-source";
import type { Product } from "@/features/catalog/types";
import { CATALOG_DOCUMENT, CATALOG_PDF_URL } from "@/lib/catalog-pdf";
import { formatDateTime } from "@/utils/format-date";

import styles from "./product-details.module.css";

/** Everything about one product: what it is on the left; its catalog page, to check it, on the right. */
export function ProductDetails({ product }: { product: Product }) {
  return (
    <div className={`${styles.layout} ${product.page === null ? styles.noPage : ""}`}>
      <div className={styles.column}>
        <Card className={styles.photoCard}>
          <div className={styles.photo}>
            <CategoryPhoto category={product.category} />
          </div>
          {/* So nobody takes the photo for the product itself. */}
          <span className={styles.caption}>{product.category} · example photo</span>
        </Card>
        <Card>
          <CardBody>
            <h2>Specs</h2>
            <ul className={styles.specs}>
              {product.specs.split(", ").map((spec, i) => (
                <li key={i}>{spec}</li>
              ))}
            </ul>
            <h2>Description</h2>
            <p className={styles.description}>{product.description}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <dl className={styles.meta}>
              <dt>ID</dt>
              <dd className={styles.id}>{product.id}</dd>
              <dt>Added</dt>
              <dd>{formatDateTime(product.created_at)}</dd>
              <dt>Changed</dt>
              <dd>{formatDateTime(product.updated_at)}</dd>
            </dl>
          </CardBody>
        </Card>
      </div>
      <Card>
        <CardBody>
          <h2>{product.page === null ? "Source" : "In the catalog"}</h2>
          {product.page === null ? (
            <>
              <ProductSource page={null} />
              <p className={styles.note}>Not in the catalog PDF, so there is no page to check.</p>
            </>
          ) : (
            <PdfPagePreview url={CATALOG_PDF_URL} name={CATALOG_DOCUMENT} page={product.page} />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
