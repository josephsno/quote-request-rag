/**
 * Every app route and the screen it opens. The URLs match docs/flows/: state a person could
 * share (filters, page, the product open) lives in the URL, so Back, refresh and links work.
 */
import { createBrowserRouter, type RouteObject } from "react-router";

import { CatalogListRoute } from "@/app/routes/catalog/catalog-list";
import { ProductDetailRoute } from "@/app/routes/catalog/product-detail";
import { HomeRoute } from "@/app/routes/home/home";
import { NotFound } from "@/app/routes/not-found";
import { QuoteNewRoute } from "@/app/routes/quotes/quote-new";
import { QuoteResultRoute } from "@/app/routes/quotes/quote-result";
import { RootLayout } from "@/app/routes/root-layout";

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <HomeRoute /> },
      { path: "quotes/new", element: <QuoteNewRoute /> },
      { path: "quotes/result", element: <QuoteResultRoute /> },
      { path: "catalog", element: <CatalogListRoute /> },
      { path: "catalog/products/:productId", element: <ProductDetailRoute /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];

export function makeRouter() {
  return createBrowserRouter(routes);
}
