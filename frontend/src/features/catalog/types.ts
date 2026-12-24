/** Products as the API sends and takes them (backend/app/catalog/schemas.py). Fields stay snake_case. */

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  specs: string;
  description: string;
  /** Its page in the catalog PDF, or null for a product added in the app. */
  page: number | null;
  created_at: string;
  updated_at: string;
}

/** What a person types to add a product (POST /products). */
export interface ProductInput {
  sku: string;
  name: string;
  category: string;
  specs: string;
  description: string;
}

/** Only the fields that changed (PATCH /products/{id}). */
export type ProductChanges = Partial<ProductInput>;

export interface CategoryCount {
  name: string;
  products: number;
}

/** GET /products filters and paging. A type, not an interface, so it fits the client's Query. */
export type ProductsQuery = {
  category?: string;
  /** Words to find in the SKU, name, category or specs. */
  q?: string;
  /** One whole SKU. */
  sku?: string;
  limit: number;
  offset: number;
};
