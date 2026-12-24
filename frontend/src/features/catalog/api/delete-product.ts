/** DELETE /api/v1/products/{id}: remove a product (the backend keeps it, marked deleted). */
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { catalogKeys } from "@/features/catalog/api/keys";
import { api } from "@/lib/api-client";

export function deleteProduct(id: string): Promise<void> {
  return api.delete(`/products/${encodeURIComponent(id)}`);
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProduct,
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: catalogKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.categories() });
    },
  });
}
