/** GET /api/v1/products: one page of products, filtered by category, words or SKU. */
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { catalogKeys } from "@/features/catalog/api/keys";
import type { Product, ProductsQuery } from "@/features/catalog/types";
import { api } from "@/lib/api-client";
import type { Page } from "@/types/api";

export function getProducts(query: ProductsQuery, signal?: AbortSignal): Promise<Page<Product>> {
  return api.get<Page<Product>>("/products", { query, signal });
}

export function useProducts(query: ProductsQuery, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: catalogKeys.list(query),
    queryFn: ({ signal }) => getProducts(query, signal),
    // Keep showing the last page while the next one loads, so the table doesn't flash empty.
    placeholderData: keepPreviousData,
    enabled: options.enabled,
  });
}
