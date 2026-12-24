import { Peek } from "@/components/ui/peek";
import type { Product } from "@/features/catalog/types";
import { formatDate } from "@/utils/format-date";

/** A product at a glance, for a hover card: what the list row has no room for. */
export function ProductPeek({ product }: { product: Product }) {
  return (
    <Peek
      title={product.name}
      label={product.category}
      facts={product.specs.split(", ")}
      text={product.description}
      footStart={product.page === null ? "Added in the app" : `Catalog page ${product.page}`}
      footEnd={`Changed ${formatDate(product.updated_at)}`}
    />
  );
}
