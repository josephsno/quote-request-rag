import { useCallback, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { Modal } from "@/components/ui/modal";
import { useCreateProduct } from "@/features/catalog/api/create-product";
import { useCategories } from "@/features/catalog/api/get-categories";
import { ProductForm } from "@/features/catalog/components/product-form";
import type { ProductInput } from "@/features/catalog/types";
import { toast } from "@/lib/toast";

import { useRefreshHealth } from "./use-refresh-health";

const EMPTY: ProductInput = { sku: "", name: "", category: "", specs: "", description: "" };

/** /catalog/new: a modal over the catalog list to add a product, which then opens. */
export function ProductNewRoute() {
  const navigate = useNavigate();
  const categories = useCategories();
  const creation = useCreateProduct();
  const refreshHealth = useRefreshHealth();
  const [dirty, setDirty] = useState(false);

  // Back to the list as it was. Replaced, so the browser's Back doesn't open the form again.
  const { search } = useLocation();
  const backToList = useCallback(
    () => void navigate(`/catalog${search}`, { replace: true }),
    [navigate, search],
  );

  function save(values: ProductInput) {
    creation.mutate(values, {
      onSuccess: (product) => {
        toast(`${product.name} added.`);
        refreshHealth();
        void navigate(`/catalog/products/${product.id}`, { replace: true });
      },
    });
  }

  return (
    <Modal
      title="Add a product"
      description="It is searchable in the next quote."
      keepOpen={dirty}
      onClose={backToList}
    >
      {(close) => (
        <ProductForm
          initial={EMPTY}
          categories={categories.data?.map((c) => c.name) ?? []}
          submitLabel="Add product"
          onCancel={close}
          onDirtyChange={setDirty}
          pending={creation.isPending}
          error={creation.error}
          onSubmit={save}
        />
      )}
    </Modal>
  );
}
