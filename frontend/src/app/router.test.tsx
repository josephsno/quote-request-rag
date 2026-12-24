import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderApp } from "@/app/render-app";
import { errorResponse, jsonResponse, mockFetch } from "@/testing/fetch";

const HEALTH = { status: "ok", mode: "offline", products: 36, search_up_to_date: true };

describe("app routes", () => {
  it("sends / to a new quote", async () => {
    mockFetch(() => jsonResponse(HEALTH));
    const router = renderApp("/");

    expect(await screen.findByRole("heading", { name: "New quote" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/quotes/new");
    expect(screen.getByRole("link", { name: "New quote" })).toHaveAttribute("aria-current", "page");
  });

  it("sends the results screen back to New quote when there is no answer yet", async () => {
    mockFetch(() => jsonResponse(HEALTH));
    const router = renderApp("/quotes/result");

    expect(await screen.findByRole("heading", { name: "New quote" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/quotes/new");
  });

  it("shows a not-found page for an unknown URL", async () => {
    mockFetch(() => jsonResponse(HEALTH));
    renderApp("/no/such/page");

    expect(
      await screen.findByRole("heading", { name: "This page doesn't exist" }),
    ).toBeInTheDocument();
  });

  it("shows how the API matches", async () => {
    mockFetch(() => jsonResponse(HEALTH));
    renderApp("/quotes/new");

    expect(await screen.findByText("Offline matching")).toBeInTheDocument();
  });

  it("warns when the search is behind the catalog", async () => {
    mockFetch(() => jsonResponse({ ...HEALTH, search_up_to_date: false }));
    renderApp("/quotes/new");

    expect(await screen.findByText("Search out of date")).toBeInTheDocument();
  });

  it("says so when the API can't be reached", async () => {
    mockFetch(() => errorResponse(500, "internal_error"));
    renderApp("/quotes/new");

    expect(await screen.findByText("API unreachable")).toBeInTheDocument();
  });
});
