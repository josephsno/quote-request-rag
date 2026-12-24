/**
 * The same rules the backend applies to a product (backend/app/catalog/schemas.py), checked in
 * the browser first so most mistakes never reach the API. The API still checks everything.
 */
import type { ProductInput } from "@/features/catalog/types";

export type ProductField = keyof ProductInput;
export type ProductErrors = Partial<Record<ProductField, string>>;

export const PRODUCT_FIELDS: ProductField[] = ["sku", "name", "category", "specs", "description"];

export const MAX_LENGTH: Record<ProductField, number> = {
  sku: 64,
  name: 200,
  category: 100,
  specs: 2000,
  description: 2000,
};

const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]*$/;

const MISSING: Record<ProductField, string> = {
  sku: "Give the product a SKU.",
  name: "Give the product a name.",
  category: "Pick a category, or type a new one.",
  specs: "Write the product's specs, with units.",
  description: "Describe the product in a sentence or two.",
};

/** Trims every field, as the backend does before checking. */
export function trimProduct(values: ProductInput): ProductInput {
  return {
    sku: values.sku.trim(),
    name: values.name.trim(),
    category: values.category.trim(),
    specs: values.specs.trim(),
    description: values.description.trim(),
  };
}

/** One message per field that breaks a rule. An empty object means the product can be sent. */
export function checkProduct(values: ProductInput): ProductErrors {
  const trimmed = trimProduct(values);
  const errors: ProductErrors = {};
  for (const field of PRODUCT_FIELDS) {
    const value = trimmed[field];
    if (!value) errors[field] = MISSING[field];
    else if (value.length > MAX_LENGTH[field])
      errors[field] = `Keep it to ${MAX_LENGTH[field].toLocaleString()} characters.`;
  }
  if (trimmed.sku && !errors.sku && !SKU_PATTERN.test(trimmed.sku)) {
    errors.sku = "Use letters, digits and hyphens only, starting with a letter or digit.";
  }
  return errors;
}

/** The fields whose trimmed value differs from the product's, for PATCH. */
export function changedFields(original: ProductInput, values: ProductInput): Partial<ProductInput> {
  const trimmed = trimProduct(values);
  const changes: Partial<ProductInput> = {};
  for (const field of PRODUCT_FIELDS) {
    if (trimmed[field] !== original[field]) changes[field] = trimmed[field];
  }
  return changes;
}

/** The text search reads for a product (the backend's search_text), so people see what counts. */
export function searchText(values: ProductInput): string {
  const t = trimProduct(values);
  return [t.name, t.category, t.specs, t.description].filter(Boolean).join(". ");
}
