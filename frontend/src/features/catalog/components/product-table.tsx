import { Link } from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HoverCard } from "@/components/ui/hover-card";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductPeek } from "@/features/catalog/components/product-peek";
import { ProductSource } from "@/features/catalog/components/product-source";
import type { Product } from "@/features/catalog/types";
import { formatDate } from "@/utils/format-date";

import styles from "./product-table.module.css";

interface ProductTableProps {
  /** Undefined while the first page loads: grey rows are shown instead. */
  products: Product[] | undefined;
  /** How many grey rows to show while loading. */
  loadingRows?: number;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

/**
 * The catalog's products, one per row; on a phone, one card per product. Hovering a name shows
 * the product at a glance.
 */
export function ProductTable({ products, loadingRows = 5, onEdit, onDelete }: ProductTableProps) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>SKU</th>
            <th>Name</th>
            <th>Category</th>
            <th>Source</th>
            <th className={styles.hideMobile}>Updated</th>
            <th className={styles.actions}>
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody aria-busy={!products || undefined}>
          {products
            ? products.map((product) => (
                <tr key={product.id}>
                  <td data-label="SKU">
                    <span className={styles.sku}>{product.sku}</span>
                  </td>
                  <td className={styles.name} data-label="Name">
                    <HoverCard content={<ProductPeek product={product} />}>
                      <Link to={`/catalog/products/${product.id}`}>{product.name}</Link>
                      <div className={`${styles.specs} ${styles.hideMobile}`}>{product.specs}</div>
                    </HoverCard>
                  </td>
                  <td data-label="Category">
                    <Badge>{product.category}</Badge>
                  </td>
                  <td data-label="Source">
                    <ProductSource page={product.page} />
                  </td>
                  <td className={`${styles.date} ${styles.hideMobile}`}>
                    {formatDate(product.updated_at)}
                  </td>
                  <td className={styles.actions}>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit ${product.name}`}
                      onClick={() => onEdit(product)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${product.name}`}
                      onClick={() => onDelete(product)}
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))
            : Array.from({ length: loadingRows }, (_, i) => (
                <tr key={i}>
                  <td>
                    <Skeleton width="70px" />
                  </td>
                  <td>
                    <Skeleton width="60%" />
                  </td>
                  <td>
                    <Skeleton width="90px" />
                  </td>
                  <td>
                    <Skeleton width="80px" />
                  </td>
                  <td className={styles.hideMobile}>
                    <Skeleton width="70px" />
                  </td>
                  <td />
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
