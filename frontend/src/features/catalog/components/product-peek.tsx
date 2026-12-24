import { Badge } from "@/components/ui/badge";
import type { Product } from "@/features/catalog/types";
import { formatDate } from "@/utils/format-date";

import styles from "./product-peek.module.css";

/** A product at a glance, for a hover card: what the list row has no room for. */
export function ProductPeek({ product }: { product: Product }) {
  return (
    <div className={styles.peek}>
      <div className={styles.head}>
        <strong>{product.name}</strong>
        <Badge>{product.category}</Badge>
      </div>
      <ul className={styles.specs}>
        {product.specs.split(", ").map((spec, i) => (
          <li key={i}>{spec}</li>
        ))}
      </ul>
      <p className={styles.description}>{product.description}</p>
      <div className={styles.foot}>
        <span>{product.page === null ? "Added in the app" : `Catalog page ${product.page}`}</span>
        <span>Changed {formatDate(product.updated_at)}</span>
      </div>
    </div>
  );
}
