import { Link, useNavigate } from "react-router";

import { PageHead } from "@/components/layout/page-head";
import { useCreateProduct } from "@/features/catalog/api/create-product";
import { useCategories } from "@/features/catalog/api/get-categories";
import { ProductForm } from "@/features/catalog/components/product-form";
import type { ProductInput } from "@/features/catalog/types";
import { toast } from "@/lib/toast";

import { useRefreshHealth } from "./use-refresh-health";

const EMPTY: ProductInput = { sku: "", name: "", category: "", specs: "", description: "" };

/** /catalog/new: add a product, then open it. */
export function ProductNewRoute() {
  const navigate = useNavigate();
  const categories = useCategories();
  const creation = useCreateProduct();
  const refreshHealth = useRefreshHealth();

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
    <>
      <PageHead
        title="Add a product"
        breadcrumb={
          <>
            <Link to="/catalog">Catalog</Link> / New product
          </>
        }
        description="It is searchable in the next quote."
      />
      <ProductForm
        initial={EMPTY}
        categories={categories.data?.map((c) => c.name) ?? []}
        submitLabel="Add product"
        cancelTo="/catalog"
        pending={creation.isPending}
        error={creation.error}
        onSubmit={save}
      />
    </>
  );
}
