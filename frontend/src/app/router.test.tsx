import { QueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { AppProvider } from "@/app/provider";
import { routes } from "@/app/router";
import { errorResponse, jsonResponse, mockFetch } from "@/testing/fetch";

const HEALTH = { status: "ok", mode: "offline", products: 36, search_up_to_date: true };

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <AppProvider queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProvider>,
  );
  return router;
}

describe("app routes", () => {
  it("sends / to a new quote", async () => {
    mockFetch(() => jsonResponse(HEALTH));
    const router = renderAt("/");

    expect(await screen.findByRole("heading", { name: "New quote" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/quotes/new");
    expect(screen.getByRole("link", { name: "New quote" })).toHaveAttribute("aria-current", "page");
  });

  it.each([
    ["/catalog", "Catalog"],
    ["/catalog/new", "Add product"],
    ["/catalog/products/0190a0b2-0000-7000-8000-000000000000", "Product"],
    ["/catalog/products/0190a0b2-0000-7000-8000-000000000000/edit", "Edit product"],
    ["/quotes/result", "Results"],
  ])("opens %s", async (path, heading) => {
    mockFetch(() => jsonResponse(HEALTH));
    renderAt(path);

    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
  });

  it("shows a not-found page for an unknown URL", async () => {
    mockFetch(() => jsonResponse(HEALTH));
    renderAt("/no/such/page");

    expect(
      await screen.findByRole("heading", { name: "This page doesn't exist" }),
    ).toBeInTheDocument();
  });

  it("shows how the API matches", async () => {
    mockFetch(() => jsonResponse(HEALTH));
    renderAt("/catalog");

    expect(await screen.findByText("Offline matching")).toBeInTheDocument();
  });

  it("warns when the search is behind the catalog", async () => {
    mockFetch(() => jsonResponse({ ...HEALTH, search_up_to_date: false }));
    renderAt("/catalog");

    expect(await screen.findByText("Search out of date")).toBeInTheDocument();
  });

  it("says so when the API can't be reached", async () => {
    mockFetch(() => errorResponse(500, "internal_error"));
    renderAt("/catalog");

    expect(await screen.findByText("API unreachable")).toBeInTheDocument();
  });
});
