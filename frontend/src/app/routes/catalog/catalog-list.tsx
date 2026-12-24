import { useCallback, useState } from "react";
import { useSearchParams } from "react-router";

import { PageHead } from "@/components/layout/page-head";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardFoot, CardHead } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Pagination } from "@/components/ui/pagination";
import { useDeleteProduct } from "@/features/catalog/api/delete-product";
import { useCategories } from "@/features/catalog/api/get-categories";
import { useProducts } from "@/features/catalog/api/get-products";
import { CatalogFilters } from "@/features/catalog/components/catalog-filters";
import { DeleteProductDialog } from "@/features/catalog/components/delete-product-dialog";
import { ProductTable } from "@/features/catalog/components/product-table";
import type { Product } from "@/features/catalog/types";
import { SearchStatusAlert } from "@/features/health/components/search-status-alert";
import { ApiError } from "@/lib/api-client";
import { toast } from "@/lib/toast";

import { AddProduct } from "./add-product";
import styles from "./catalog.module.css";
import { EditProduct } from "./edit-product";
import { useRefreshHealth } from "./use-refresh-health";

export const PAGE_SIZE = 10;

/**
 * /catalog?category=&q=&page=: every product, filtered and paged, all held in the URL.
 * Adding and editing a product open over it.
 */
export function CatalogListRoute() {
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const openAdd = () => setAdding(true);
  const closeAdd = useCallback(() => setAdding(false), []);
  const closeEdit = useCallback(() => setEditing(null), []);
  const category = params.get("category");
  const search = params.get("q") ?? "";
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const products = useProducts({
    category: category ?? undefined,
    q: search || undefined,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const categories = useCategories();
  const catalogSize = categories.data?.reduce((sum, c) => sum + c.products, 0);

  const [toDelete, setToDelete] = useState<Product | null>(null);
  const deletion = useDeleteProduct();
  const refreshHealth = useRefreshHealth();

  /** Changes filters in the URL. A new filter starts again at page 1. */
  const setFilter = useCallback(
    (key: "category" | "q", value: string | null, replace = false) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(key, value);
          else next.delete(key);
          next.delete("page");
          return next;
        },
        { replace }, // typing replaces the entry, so Back doesn't step through each letter
      );
    },
    [setParams],
  );
  const onSearchChange = useCallback((value: string) => setFilter("q", value, true), [setFilter]);

  const hrefFor = (n: number) => {
    const next = new URLSearchParams(params);
    if (n > 1) next.set("page", String(n));
    else next.delete("page");
    const search = next.toString();
    return search ? `?${search}` : "/catalog";
  };

  function confirmDelete() {
    if (!toDelete) return;
    deletion.mutate(toDelete.id, {
      onSuccess: () => {
        toast(`${toDelete.name} deleted.`);
        setToDelete(null);
        refreshHealth();
      },
    });
  }

  const data = products.data;
  let body;
  if (products.isError && !data) {
    body = (
      <CardHead>
        <Alert
          tone="danger"
          title="The products couldn't be loaded."
          action={<Button onClick={() => void products.refetch()}>Try again</Button>}
        >
          {products.error.message}
        </Alert>
      </CardHead>
    );
  } else if (data && data.items.length === 0) {
    body = (
      <NoProducts
        search={search}
        category={category}
        page={page}
        hrefFor={hrefFor}
        onAdd={openAdd}
        onClear={setFilter}
      />
    );
  } else {
    body = (
      <>
        <ProductTable products={data?.items} onEdit={setEditing} onDelete={setToDelete} />
        {data && (
          <CardFoot>
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} hrefFor={hrefFor} />
          </CardFoot>
        )}
      </>
    );
  }

  return (
    <>
      <PageHead
        title="Catalog"
        description={
          catalogSize === undefined
            ? "Changes are used by the next quote, with no restart."
            : `${catalogSize} ${catalogSize === 1 ? "product" : "products"}. Changes are used by the next quote, with no restart.`
        }
        actions={
          <Button variant="primary" onClick={openAdd}>
            <Icon name="plus" /> Add product
          </Button>
        }
      />
      <div className={styles.stack}>
        <SearchStatusAlert />
        <Card>
          <CardHead>
            <CatalogFilters
              search={search}
              category={category}
              categories={categories.data ?? []}
              onSearchChange={onSearchChange}
              onCategoryChange={(value) => setFilter("category", value)}
            />
          </CardHead>
          {body}
        </Card>
      </div>
      {adding && <AddProduct onClose={closeAdd} />}
      {editing && <EditProduct product={editing} onClose={closeEdit} />}
      {toDelete && (
        <DeleteProductDialog
          product={toDelete}
          pending={deletion.isPending}
          errorMessage={deletion.error instanceof ApiError ? deletion.error.message : undefined}
          onConfirm={confirmDelete}
          onCancel={() => {
            setToDelete(null);
            deletion.reset();
          }}
        />
      )}
    </>
  );
}

interface NoProductsProps {
  search: string;
  category: string | null;
  page: number;
  hrefFor: (page: number) => string;
  onAdd: () => void;
  onClear: (key: "category" | "q", value: null) => void;
}

/** Why the list is empty, and the way out of it. */
function NoProducts({ search, category, page, hrefFor, onAdd, onClear }: NoProductsProps) {
  if (search) {
    return (
      <EmptyState
        icon="search"
        title={`Nothing matches “${search}”${category ? ` in ${category}` : ""}`}
        action={
          <div className={styles.emptyActions}>
            <Button onClick={() => onClear("q", null)}>Clear search</Button>
            <Button variant="primary" onClick={onAdd}>
              Add this product
            </Button>
          </div>
        }
      >
        Check the spelling, try fewer words, or clear the search.
      </EmptyState>
    );
  }
  if (page > 1) {
    return (
      <EmptyState
        icon="missing"
        title={`There is no page ${page}`}
        action={<ButtonLink to={hrefFor(1)}>Go to page 1</ButtonLink>}
      >
        The list is shorter than that, maybe because products were deleted.
      </EmptyState>
    );
  }
  if (category) {
    return (
      <EmptyState
        icon="package"
        title={`No products in ${category}`}
        action={<Button onClick={() => onClear("category", null)}>Show all categories</Button>}
      />
    );
  }
  return (
    <EmptyState
      icon="package"
      title="The catalog is empty"
      action={
        <Button variant="primary" onClick={onAdd}>
          <Icon name="plus" /> Add product
        </Button>
      }
    >
      Quotes can't match anything until there are products.
    </EmptyState>
  );
}
