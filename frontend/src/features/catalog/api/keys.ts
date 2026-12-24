/**
 * Query keys for everything the catalog caches. Built from one root, so a change can mark
 * all lists stale at once (catalogKeys.lists()) without touching a product just loaded.
 */
import type { ProductsQuery } from "@/features/catalog/types";

export const catalogKeys = {
  all: ["catalog"] as const,
  lists: () => [...catalogKeys.all, "list"] as const,
  list: (query: ProductsQuery) => [...catalogKeys.lists(), query] as const,
  details: () => [...catalogKeys.all, "detail"] as const,
  detail: (id: string) => [...catalogKeys.details(), id] as const,
  categories: () => [...catalogKeys.all, "categories"] as const,
};
