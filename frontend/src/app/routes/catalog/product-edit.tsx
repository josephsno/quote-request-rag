import { Link, useNavigate, useParams } from "react-router";

import { PageHead } from "@/components/layout/page-head";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useCategories } from "@/features/catalog/api/get-categories";
import { useProduct } from "@/features/catalog/api/get-product";
import { useUpdateProduct } from "@/features/catalog/api/update-product";
import { ProductForm } from "@/features/catalog/components/product-form";
import type { ProductInput } from "@/features/catalog/types";
import { changedFields } from "@/features/catalog/utils/product-rules";
import { toast } from "@/lib/toast";
import { formatDateTime } from "@/utils/format-date";

import { isMissing } from "./is-missing";
import { ProductLoading } from "./product-loading";
import { ProductNotFound } from "./product-not-found";
import { useRefreshHealth } from "./use-refresh-health";

/** /catalog/products/:productId/edit: change a product, sending only the fields that changed. */
export function ProductEditRoute() {
  const { productId = "" } = useParams();
  const product = useProduct(productId);
  const categories = useCategories();
  const update = useUpdateProduct();
  const navigate = useNavigate();
  const refreshHealth = useRefreshHealth();

  if (product.isPending) return <ProductLoading />;
  if (product.isError) {
    if (isMissing(product.error)) return <ProductNotFound />;
    return (
      <Alert
        tone="danger"
        title="The product couldn't be loaded."
        action={<Button onClick={() => void product.refetch()}>Try again</Button>}
      >
        {product.error.message}
      </Alert>
    );
  }
  // Deleted by someone else while this form was open: the save says not_found.
  if (isMissing(update.error)) return <ProductNotFound />;

  const data = product.data;
  const original: ProductInput = {
    sku: data.sku,
    name: data.name,
    category: data.category,
    specs: data.specs,
    description: data.description,
  };
  const detailUrl = `/catalog/products/${data.id}`;

  function save(values: ProductInput) {
    update.mutate(
      { id: data.id, changes: changedFields(original, values) },
      {
        onSuccess: () => {
          toast("Changes saved.");
          refreshHealth();
          void navigate(detailUrl);
        },
      },
    );
  }

  return (
    <>
      <PageHead
        title={`Edit ${data.name}`}
        breadcrumb={
          <>
            <Link to="/catalog">Catalog</Link> / <Link to={detailUrl}>{data.name}</Link> / Edit
          </>
        }
      />
      <ProductForm
        // A fresh form when another product opens in this same route.
        key={data.id}
        initial={original}
        categories={categories.data?.map((c) => c.name) ?? []}
        submitLabel="Save changes"
        onCancel={detailUrl}
        productId={data.id}
        pending={update.isPending}
        error={update.error}
        requireChange
        footNote={`Last changed ${formatDateTime(data.updated_at)}`}
        onSubmit={save}
      />
    </>
  );
}
