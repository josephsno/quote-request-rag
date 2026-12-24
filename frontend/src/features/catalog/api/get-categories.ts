/** GET /api/v1/products/categories: every category with a product, A to Z, with counts. */
import { useQuery } from "@tanstack/react-query";

import { catalogKeys } from "@/features/catalog/api/keys";
import type { CategoryCount } from "@/features/catalog/types";
import { api } from "@/lib/api-client";

export function getCategories(signal?: AbortSignal): Promise<CategoryCount[]> {
  return api.get<CategoryCount[]>("/products/categories", { signal });
}

export function useCategories() {
  return useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: ({ signal }) => getCategories(signal),
  });
}
