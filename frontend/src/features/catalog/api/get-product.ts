/** GET /api/v1/products/{id}: one product. */
import { useCallback } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { catalogKeys } from "@/features/catalog/api/keys";
import type { Product } from "@/features/catalog/types";
import { api } from "@/lib/api-client";
import type { Page } from "@/types/api";

export function getProduct(id: string, signal?: AbortSignal): Promise<Product> {
  return api.get<Product>(`/products/${encodeURIComponent(id)}`, { signal });
}

function productQuery(id: string) {
  return {
    queryKey: catalogKeys.detail(id),
    queryFn: ({ signal }: { signal: AbortSignal }) => getProduct(id, signal),
  };
}

/** The product as a catalog list last showed it; the newest, when several lists have it. */
function findInLists(queryClient: QueryClient, id: string): Product | undefined {
  return queryClient
    .getQueriesData<Page<Product>>({ queryKey: catalogKeys.lists() })
    .flatMap(([, page]) => page?.items.filter((product) => product.id === id) ?? [])
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
}

/**
 * One product. Coming from the catalog, it shows at once what the list already had, and still
 * asks the server, so a change or a deletion made elsewhere is seen.
 */
export function useProduct(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    ...productQuery(id),
    placeholderData: () => findInLists(queryClient, id),
  });
}

/** Loads a product before it's opened, such as while its link is hovered. Fails quietly. */
export function usePrefetchProduct() {
  const queryClient = useQueryClient();
  return useCallback(
    (id: string) => void queryClient.prefetchQuery(productQuery(id)),
    [queryClient],
  );
}
