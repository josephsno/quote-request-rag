import { useState } from "react";

import { Modal } from "@/components/ui/modal";
import { useCategories } from "@/features/catalog/api/get-categories";
import { useUpdateProduct } from "@/features/catalog/api/update-product";
import { ProductForm } from "@/features/catalog/components/product-form";
import type { Product, ProductInput } from "@/features/catalog/types";
import { changedFields } from "@/features/catalog/utils/product-rules";
import { toast } from "@/lib/toast";
import { formatDateTime } from "@/utils/format-date";

import { useRefreshHealth } from "./use-refresh-health";

interface EditProductProps {
  product: Product;
  onClose: () => void;
}

/**
 * A modal to change a product, over the list or the product's own screen. It sends only the
 * fields that changed, and closes once they are saved.
 */
export function EditProduct({ product, onClose }: EditProductProps) {
  const categories = useCategories();
  const update = useUpdateProduct();
  const refreshHealth = useRefreshHealth();
  const [dirty, setDirty] = useState(false);
  // As it was on opening, so a save or a refetch behind the modal doesn't move the form.
  const [original] = useState<ProductInput>(() => ({
    sku: product.sku,
    name: product.name,
    category: product.category,
    specs: product.specs,
    description: product.description,
  }));

  function save(values: ProductInput, close: () => void) {
    update.mutate(
      { id: product.id, changes: changedFields(original, values) },
      {
        onSuccess: () => {
          toast("Changes saved.");
          refreshHealth();
          close();
        },
      },
    );
  }

  return (
    <Modal title={`Edit ${original.name}`} keepOpen={dirty} onClose={onClose}>
      {(close) => (
        <ProductForm
          initial={original}
          categories={categories.data?.map((c) => c.name) ?? []}
          submitLabel="Save changes"
          onCancel={close}
          onDirtyChange={setDirty}
          productId={product.id}
          pending={update.isPending}
          error={update.error}
          requireChange
          footNote={`Last changed ${formatDateTime(product.updated_at)}`}
          onSubmit={(values) => save(values, close)}
        />
      )}
    </Modal>
  );
}
