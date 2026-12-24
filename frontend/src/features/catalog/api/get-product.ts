/** GET /api/v1/products/{id}: one product. */
import { useQuery } from "@tanstack/react-query";

import { catalogKeys } from "@/features/catalog/api/keys";
import type { Product } from "@/features/catalog/types";
import { api } from "@/lib/api-client";

export function getProduct(id: string, signal?: AbortSignal): Promise<Product> {
  return api.get<Product>(`/products/${encodeURIComponent(id)}`, { signal });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: catalogKeys.detail(id),
    queryFn: ({ signal }) => getProduct(id, signal),
  });
}
