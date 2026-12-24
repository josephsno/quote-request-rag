/** PATCH /api/v1/products/{id}: change only the fields sent. Fails with not_found, sku_taken or invalid_request. */
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { catalogKeys } from "@/features/catalog/api/keys";
import type { Product, ProductChanges } from "@/features/catalog/types";
import { api, ApiError } from "@/lib/api-client";

export interface UpdateProductArgs {
  id: string;
  changes: ProductChanges;
}

export function updateProduct({ id, changes }: UpdateProductArgs): Promise<Product> {
  return api.patch<Product>(`/products/${encodeURIComponent(id)}`, { body: changes });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProduct,
    onSuccess: (product) => {
      queryClient.setQueryData(catalogKeys.detail(product.id), product);
      void queryClient.invalidateQueries({ queryKey: catalogKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.categories() });
    },
    onError: (error) => {
      // Deleted meanwhile: load everything again, so it goes from the screen too.
      if (error instanceof ApiError && error.code === "not_found")
        void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });
}
