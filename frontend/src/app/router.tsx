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
import { Planned } from "@/app/routes/planned";
import { RootLayout } from "@/app/routes/root-layout";

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <Navigate to="/quotes/new" replace /> },
      { path: "quotes/new", element: <Planned title="New quote" /> },
      { path: "quotes/result", element: <Planned title="Results" /> },
      { path: "catalog", element: <CatalogListRoute /> },
      { path: "catalog/new", element: <ProductNewRoute /> },
      { path: "catalog/products/:productId", element: <ProductDetailRoute /> },
      { path: "catalog/products/:productId/edit", element: <ProductEditRoute /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];

export function makeRouter() {
  return createBrowserRouter(routes);
}
