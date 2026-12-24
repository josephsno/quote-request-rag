import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "@/app/render-app";
import { errorResponse, jsonResponse, mockFetch } from "@/testing/fetch";

const HEALTH = { status: "ok", mode: "offline", products: 36, search_up_to_date: true };

describe("app routes", () => {
  it("opens on the home page, with a way into a quote and each category", async () => {
    mockFetch((url) =>
      jsonResponse(url.includes("/categories") ? [{ name: "Power tools", products: 4 }] : HEALTH),
    );
    const router = renderApp("/");

    expect(await screen.findByRole("link", { name: /Power tools/ })).toHaveAttribute(
      "href",
      "/catalog?category=Power%20tools",
    );
    expect(screen.getByRole("link", { name: "Browse the catalog" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Start a quote" }));

    expect(await screen.findByRole("heading", { name: "New quote" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/quotes/new");
    expect(screen.getByRole("link", { name: "New quote" })).toHaveAttribute("aria-current", "page");
  });

  it("leaves the categories out of the home page when they can't be loaded", async () => {
    mockFetch(() => errorResponse(500, "internal_error"));
    renderApp("/");

    expect(await screen.findByText("API unreachable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start a quote" })).toBeInTheDocument();
    expect(screen.queryByText("Browse by category")).not.toBeInTheDocument();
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
