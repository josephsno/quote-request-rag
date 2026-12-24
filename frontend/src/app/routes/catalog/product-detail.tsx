import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { PageHead } from "@/components/layout/page-head";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDeleteProduct } from "@/features/catalog/api/delete-product";
import { useProduct } from "@/features/catalog/api/get-product";
import { DeleteProductDialog } from "@/features/catalog/components/delete-product-dialog";
import { ProductDetails } from "@/features/catalog/components/product-details";
import { SimilarProducts } from "@/features/catalog/components/similar-products";
import { SearchStatusAlert } from "@/features/health/components/search-status-alert";
import { ApiError } from "@/lib/api-client";
import { toast } from "@/lib/toast";

import styles from "./catalog.module.css";
import { EditProduct } from "./edit-product";
import { isMissing } from "./is-missing";
import { ProductLoading } from "./product-loading";
import { ProductNotFound } from "./product-not-found";
import { useRefreshHealth } from "./use-refresh-health";

/** /catalog/products/:productId: one product, with Edit and Delete. */
export function ProductDetailRoute() {
  const { productId = "" } = useParams();
  const product = useProduct(productId);
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  // The id, not true: a link in the form can open another product in this same route.
  const [editingId, setEditingId] = useState<string | null>(null);
  const closeEdit = useCallback(() => setEditingId(null), []);
  const deletion = useDeleteProduct();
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

  const data = product.data;
  function confirmDelete() {
    deletion.mutate(data.id, {
      onSuccess: () => {
        toast(`${data.name} deleted.`);
        refreshHealth();
        void navigate("/catalog");
      },
    });
  }

  return (
    <>
      <PageHead
        title={data.name}
        breadcrumb={
          <>
            <Link to="/catalog">Catalog</Link> /{" "}
            <Link to={`/catalog?category=${encodeURIComponent(data.category)}`}>
              {data.category}
            </Link>
          </>
        }
        description={
          <div className={styles.titleRow}>
            <span className={styles.sku}>{data.sku}</span>
            <Badge>{data.category}</Badge>
          </div>
        }
        actions={
          <>
            <Button onClick={() => setConfirming(true)}>Delete</Button>
            <Button variant="primary" onClick={() => setEditingId(data.id)}>
              Edit
            </Button>
          </>
        }
      />
      <div className={styles.stack}>
        <SearchStatusAlert />
        <ProductDetails product={data} />
        <SimilarProducts product={data} />
      </div>
      {editingId === data.id && <EditProduct product={data} onClose={closeEdit} />}
      {confirming && (
        <DeleteProductDialog
          product={data}
          pending={deletion.isPending}
          errorMessage={deletion.error instanceof ApiError ? deletion.error.message : undefined}
          onConfirm={confirmDelete}
          onCancel={() => {
            setConfirming(false);
            deletion.reset();
          }}
        />
      )}
    </>
  );
}
