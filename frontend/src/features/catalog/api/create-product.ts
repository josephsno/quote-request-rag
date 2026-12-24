/** POST /api/v1/products: add a product. Fails with sku_taken (409) or invalid_request (422). */
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { catalogKeys } from "@/features/catalog/api/keys";
import type { Product, ProductInput } from "@/features/catalog/types";
import { api } from "@/lib/api-client";

export function createProduct(input: ProductInput): Promise<Product> {
  return api.post<Product>("/products", { body: input });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createProduct,
    onSuccess: (product) => {
      queryClient.setQueryData(catalogKeys.detail(product.id), product);
      void queryClient.invalidateQueries({ queryKey: catalogKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.categories() });
    },
  });
}
