import { Link } from "react-router";

import { useProducts } from "@/features/catalog/api/get-products";
import type { Product } from "@/features/catalog/types";

import styles from "./similar-products.module.css";

const SHOWN = 4;

/**
 * Other products in the same category, to compare or offer instead. It is an extra: with none,
 * or when they can't be loaded, nothing is shown.
 */
export function SimilarProducts({ product }: { product: Product }) {
  // One more than is shown, because the product itself may be among them.
  const { data, isPlaceholderData } = useProducts({
    category: product.category,
    limit: SHOWN + 1,
    offset: 0,
  });
  const others = data?.items.filter(({ id }) => id !== product.id).slice(0, SHOWN) ?? [];
  if (others.length === 0 || isPlaceholderData) return null;

  return (
    <section aria-labelledby="similar-products">
      <div className={styles.head}>
        <h2 id="similar-products">More in {product.category}</h2>
        <Link to={`/catalog?category=${encodeURIComponent(product.category)}`}>See all</Link>
      </div>
      <ul className={styles.list}>
        {others.map((other) => (
          <li key={other.id}>
            <Link to={`/catalog/products/${other.id}`} className={styles.card}>
              <span className={styles.sku}>{other.sku}</span>
              <strong>{other.name}</strong>
              <span className={styles.specs}>{other.specs}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
