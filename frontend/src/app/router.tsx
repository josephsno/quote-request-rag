/**
 * Every app route and the screen it opens. The URLs match docs/flows/: state a person could
 * share (filters, page, the product open) lives in the URL, so Back, refresh and links work.
 */
import { createBrowserRouter, Navigate, type RouteObject } from "react-router";

import { CatalogListRoute } from "@/app/routes/catalog/catalog-list";
import { ProductDetailRoute } from "@/app/routes/catalog/product-detail";
import { ProductEditRoute } from "@/app/routes/catalog/product-edit";
import { ProductNewRoute } from "@/app/routes/catalog/product-new";
import { NotFound } from "@/app/routes/not-found";
import { QuoteNewRoute } from "@/app/routes/quotes/quote-new";
import { QuoteResultRoute } from "@/app/routes/quotes/quote-result";
import { RootLayout } from "@/app/routes/root-layout";

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <Navigate to="/quotes/new" replace /> },
      { path: "quotes/new", element: <QuoteNewRoute /> },
      { path: "quotes/result", element: <QuoteResultRoute /> },
      {
        path: "catalog",
        element: <CatalogListRoute />,
        children: [{ path: "new", element: <ProductNewRoute /> }], // a modal over the list
      },
      { path: "catalog/products/:productId", element: <ProductDetailRoute /> },
      { path: "catalog/products/:productId/edit", element: <ProductEditRoute /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];

export function makeRouter() {
  return createBrowserRouter(routes);
}
