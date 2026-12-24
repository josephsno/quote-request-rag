import { apiUrl } from "@/lib/api-client";

/** The PDF the products were imported from. The browser opens it itself, so it isn't fetched. */
export const CATALOG_PDF_URL = apiUrl("/products/catalog-pdf");
