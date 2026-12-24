import { Card, CardBody } from "@/components/ui/card";
import { ProductSource } from "@/features/catalog/components/product-source";
import type { Product } from "@/features/catalog/types";
import { formatDateTime } from "@/utils/format-date";

import styles from "./product-details.module.css";

/** Everything about one product: what it is on the left; where it came from and when, on the right. */
export function ProductDetails({ product }: { product: Product }) {
  return (
    <div className={styles.layout}>
      <Card>
        <CardBody>
          <dl className={styles.dl}>
            <dt>Specs</dt>
            <dd>{product.specs}</dd>
            <dt>Description</dt>
            <dd>{product.description}</dd>
          </dl>
        </CardBody>
      </Card>
      <aside className={styles.aside}>
        <Card>
          <CardBody>
            <h2>Source</h2>
            <ProductSource page={product.page} />
            <p className={styles.note}>
              {product.page === null
                ? "Not in the catalog PDF, so there is no page to check."
                : "Imported from the catalog PDF. Quotes that match this product point people here to check it."}
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <dl className={`${styles.dl} ${styles.meta}`}>
              <dt>ID</dt>
              <dd className={styles.id}>{product.id}</dd>
              <dt>Added</dt>
              <dd>{formatDateTime(product.created_at)}</dd>
              <dt>Changed</dt>
              <dd>{formatDateTime(product.updated_at)}</dd>
            </dl>
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}
