import { useState } from "react";
import { useNavigate } from "react-router";

import { Modal } from "@/components/ui/modal";
import { useCreateProduct } from "@/features/catalog/api/create-product";
import { useCategories } from "@/features/catalog/api/get-categories";
import { ProductForm } from "@/features/catalog/components/product-form";
import type { ProductInput } from "@/features/catalog/types";
import { toast } from "@/lib/toast";

import { useRefreshHealth } from "./use-refresh-health";

const EMPTY: ProductInput = { sku: "", name: "", category: "", specs: "", description: "" };

/** A modal over the catalog list to add a product, which then opens. The list stays as it was. */
export function AddProduct({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const categories = useCategories();
  const creation = useCreateProduct();
  const refreshHealth = useRefreshHealth();
  const [dirty, setDirty] = useState(false);

  function save(values: ProductInput) {
    creation.mutate(values, {
      onSuccess: (product) => {
        toast(`${product.name} added.`);
        refreshHealth();
        void navigate(`/catalog/products/${product.id}`);
      },
    });
  }

  return (
    <Modal
      title="Add a product"
      description="It is searchable in the next quote."
      keepOpen={dirty}
      onClose={onClose}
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
