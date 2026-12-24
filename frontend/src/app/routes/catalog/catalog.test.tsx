import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "@/app/render-app";

import { fakeCatalogApi, makeProduct } from "./fake-catalog-api";

const many = (count: number) => Array.from({ length: count }, (_, i) => makeProduct(i + 1));
const rows = () => screen.getAllByRole("row").slice(1); // without the header row

describe("catalog list", () => {
  it("shows one page of products, with the total and page links", async () => {
    fakeCatalogApi(many(25));
    renderApp("/catalog");

    expect(await screen.findByRole("link", { name: "Product 1" })).toBeInTheDocument();
    expect(rows()).toHaveLength(10);
    expect(screen.getByText("25 products. Changes are used by the next quote, with no restart."));
    expect(screen.getByRole("navigation", { name: "Pages" })).toHaveTextContent(
      "Showing 1–10 of 25",
    );
    expect(screen.getByRole("link", { name: "Page 3" })).toHaveAttribute("href", "/catalog?page=3");
  });

  it("reads the page from the URL and asks the API for that offset", async () => {
    const { requests } = fakeCatalogApi(many(25));
    renderApp("/catalog?page=3");

    expect(await screen.findByRole("link", { name: "Product 21" })).toBeInTheDocument();
    expect(rows()).toHaveLength(5);
    const list = requests.find((r) => r.path === "/api/v1/products");
    expect(list?.search.get("offset")).toBe("20");
  });

  it("filters by category with the chips, starting again at page 1", async () => {
    fakeCatalogApi(many(25));
    const router = renderApp("/catalog?page=2");
    await screen.findByRole("link", { name: "Product 11" });

    await userEvent.click(screen.getByRole("button", { name: "Safety" }));

    await waitFor(() => expect(router.state.location.search).toBe("?category=Safety"));
    expect(await screen.findByRole("link", { name: "Product 2" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Product 1" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Safety" })).toHaveAttribute("aria-pressed", "true");
  });

  it("finds a product by SKU once typing stops", async () => {
    fakeCatalogApi(many(12));
    const router = renderApp("/catalog");
    await screen.findByRole("link", { name: "Product 1" });

    await userEvent.type(screen.getByLabelText("Find by SKU"), "sku-7");

    await waitFor(() => expect(router.state.location.search).toBe("?sku=sku-7"));
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(screen.getByRole("link", { name: "Product 7" })).toBeInTheDocument();
  });

  it("says when no product has the SKU, and clears the search", async () => {
    fakeCatalogApi(many(3));
    renderApp("/catalog?sku=NOPE-1");

    expect(
      await screen.findByRole("heading", { name: "No product has the SKU “NOPE-1”" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));

    expect(await screen.findByRole("link", { name: "Product 1" })).toBeInTheDocument();
    expect(screen.getByLabelText("Find by SKU")).toHaveValue("");
  });

  it("says when the catalog is empty", async () => {
    fakeCatalogApi([]);
    renderApp("/catalog");

    expect(
      await screen.findByRole("heading", { name: "The catalog is empty" }),
    ).toBeInTheDocument();
  });

  it("deletes a product after asking, and says so", async () => {
    const { products } = fakeCatalogApi(many(3));
    renderApp("/catalog");
    await screen.findByRole("link", { name: "Product 2" });

    await userEvent.click(screen.getByRole("button", { name: "Delete Product 2" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Product 2?" });
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete product" }));

    expect(await screen.findByText("✓ Product 2 deleted.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(products.map((p) => p.sku)).toEqual(["SKU-1", "SKU-3"]);
  });

  it("closes the delete dialog with Escape, deleting nothing", async () => {
    const { products } = fakeCatalogApi(many(2));
    renderApp("/catalog");
    await screen.findByRole("link", { name: "Product 1" });

    await userEvent.click(screen.getByRole("button", { name: "Delete Product 1" }));
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(products).toHaveLength(2);
  });
});

describe("product detail", () => {
  it("shows the product with its source page and dates", async () => {
    fakeCatalogApi([makeProduct(4, { name: "Air Compressor 100", sku: "CMP-100" })]);
    renderApp(`/catalog/products/${makeProduct(4).id}`);

    expect(await screen.findByRole("heading", { name: "Air Compressor 100" })).toBeInTheDocument();
    expect(screen.getByText("CMP-100")).toBeInTheDocument();
    expect(screen.getByText(/page 4/)).toBeInTheDocument();
    expect(screen.getByText(makeProduct(4).id)).toBeInTheDocument();
  });

  it("says a product added in the app has no page", async () => {
    fakeCatalogApi([makeProduct(1, { page: null })]);
    renderApp(`/catalog/products/${makeProduct(1).id}`);

    expect(await screen.findByText("✎ Added in the app")).toBeInTheDocument();
  });

  it("shows not found for a deleted product or a bad id", async () => {
    fakeCatalogApi([]);
    renderApp("/catalog/products/not-a-real-id");

    expect(
      await screen.findByRole("heading", { name: "This product isn't in the catalog" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the catalog" })).toHaveAttribute(
      "href",
      "/catalog",
    );
  });

  it("deletes the product and goes back to the catalog", async () => {
    fakeCatalogApi([makeProduct(1), makeProduct(2)]);
    const router = renderApp(`/catalog/products/${makeProduct(1).id}`);
    await screen.findByRole("heading", { name: "Product 1" });

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete product" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/catalog"));
    expect(await screen.findByText("✓ Product 1 deleted.")).toBeInTheDocument();
  });
});

describe("add product", () => {
  async function fillIn(values: Record<string, string>) {
    for (const [label, value] of Object.entries(values)) {
      const input = within(screen.getByRole("dialog")).getByLabelText(label);
      await userEvent.clear(input);
      if (value) await userEvent.type(input, value);
    }
  }

  const PRESS = {
    SKU: "PRS-20",
    Category: "Workshop",
    Name: "Hydraulic Workshop Press",
    Specs: "Force 20 t, working height 950 mm",
    Description: "Floor press for bearings, bushes and bending.",
  };

  it("opens over the list, and closes back to the same page of it", async () => {
    fakeCatalogApi(many(25));
    const router = renderApp("/catalog?page=2");
    await screen.findByRole("link", { name: "Product 11" });

    await userEvent.click(screen.getByRole("link", { name: "+ Add product" }));
    expect(router.state.location.pathname).toBe("/catalog/new");
    expect(screen.getByRole("dialog", { name: "Add a product" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Product 11" })).toBeInTheDocument();
    expect(screen.getByLabelText("SKU")).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location).toMatchObject({ pathname: "/catalog", search: "?page=2" });
    expect(screen.getByRole("link", { name: "+ Add product" })).toHaveFocus();
  });

  it("isn't closed by accident once something is typed, only by its buttons", async () => {
    fakeCatalogApi(many(2));
    const router = renderApp("/catalog/new");
    const dialog = await screen.findByRole("dialog");
    await fillIn({ SKU: "PRS-20" });

    await userEvent.keyboard("{Escape}");
    await userEvent.click(dialog.parentElement!); // outside the bubble
    await new Promise((resolve) => setTimeout(resolve, 300)); // longer than closing takes
    expect(screen.getByLabelText("SKU")).toHaveValue("PRS-20");

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/catalog"));
  });

  it("adds a product and opens it", async () => {
    const { requests } = fakeCatalogApi(many(2));
    const router = renderApp("/catalog/new");
    await screen.findByRole("heading", { name: "Add a product" });

    await fillIn(PRESS);
    expect(
      screen.getByText(/^Hydraulic Workshop Press\. Workshop\. Force 20 t/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add product" }));

    expect(
      await screen.findByRole("heading", { name: "Hydraulic Workshop Press" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toMatch(/^\/catalog\/products\/.+/);
    expect(screen.getByText("✓ Hydraulic Workshop Press added.")).toBeInTheDocument();
    const post = requests.find((r) => r.method === "POST");
    expect(post?.body).toEqual({
      sku: "PRS-20",
      name: "Hydraulic Workshop Press",
      category: "Workshop",
      specs: "Force 20 t, working height 950 mm",
      description: "Floor press for bearings, bushes and bending.",
    });
  });

  it("checks the fields before sending anything", async () => {
    const { requests } = fakeCatalogApi([]);
    renderApp("/catalog/new");
    await screen.findByRole("heading", { name: "Add a product" });

    await fillIn({ ...PRESS, SKU: "PRS 20", Name: "" });
    await userEvent.click(screen.getByRole("button", { name: "Add product" }));

    expect(screen.getByText(/Use letters, digits and hyphens only/)).toBeInTheDocument();
    expect(screen.getByText("Give the product a name.")).toBeInTheDocument();
    expect(screen.getByLabelText("SKU")).toHaveFocus();
    expect(requests.some((r) => r.method === "POST")).toBe(false);
  });

  it("puts sku_taken under the SKU, with a link to the product that has it", async () => {
    fakeCatalogApi([makeProduct(1, { sku: "PRS-20" })]);
    renderApp("/catalog/new");
    await screen.findByRole("heading", { name: "Add a product" });

    await fillIn(PRESS);
    await userEvent.click(screen.getByRole("button", { name: "Add product" }));

    expect(
      await screen.findByText(/A product with the SKU PRS-20 already exists\./),
    ).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "View it" })).toHaveAttribute(
      "href",
      `/catalog/products/${makeProduct(1).id}`,
    );

    // Changing the SKU takes the message away: it was about the old one.
    await userEvent.type(screen.getByLabelText("SKU"), "B");
    expect(screen.queryByText(/already exists/)).not.toBeInTheDocument();
  });
});

describe("edit product", () => {
  it("sends only the fields that changed", async () => {
    const { requests } = fakeCatalogApi([makeProduct(1)]);
    const router = renderApp(`/catalog/products/${makeProduct(1).id}/edit`);
    await screen.findByRole("heading", { name: "Edit Product 1" });
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled(); // nothing changed yet

    await userEvent.clear(screen.getByLabelText("Name"));
    await userEvent.type(screen.getByLabelText("Name"), "Renamed product");
    await userEvent.click(save);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/catalog/products/${makeProduct(1).id}`),
    );
    expect(await screen.findByRole("heading", { name: "Renamed product" })).toBeInTheDocument();
    expect(screen.getByText("✓ Changes saved.")).toBeInTheDocument();
    const patch = requests.find((r) => r.method === "PATCH");
    expect(patch?.body).toEqual({ name: "Renamed product" });
  });

  it("shows not found when the product is gone", async () => {
    fakeCatalogApi([]);
    renderApp(`/catalog/products/${makeProduct(1).id}/edit`);

    expect(
      await screen.findByRole("heading", { name: "This product isn't in the catalog" }),
    ).toBeInTheDocument();
  });
});
