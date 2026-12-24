import { apiUrl } from "@/lib/api-client";

/** The PDF the products were imported from. The browser opens it itself, so it isn't fetched. */
export const CATALOG_PDF_URL = apiUrl("/products/catalog-pdf");

/** The PDF the backend imports products from (catalog_path in backend/app/core/config.py). */
export const CATALOG_DOCUMENT = "catalog.pdf";
