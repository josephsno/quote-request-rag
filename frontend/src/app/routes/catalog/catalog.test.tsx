import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderApp } from "@/app/render-app";

import { fakeCatalogApi, makeProduct } from "./fake-catalog-api";

const many = (count: number) => Array.from({ length: count }, (_, i) => makeProduct(i + 1));
/** Opens a row's three-dots menu and picks "Edit" or "Delete". */
async function pickAction(product: string, action: string) {
  await userEvent.click(await screen.findByRole("button", { name: `Actions for ${product}` }));
  await userEvent.click(screen.getByRole("menuitem", { name: action }));
}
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

  it("finds products by words once typing stops", async () => {
    fakeCatalogApi(many(12));
    const router = renderApp("/catalog");
    await screen.findByRole("link", { name: "Product 1" });

    await userEvent.type(screen.getByLabelText("Find a product"), "safety product");

    await waitFor(() => expect(router.state.location.search).toBe("?q=safety+product"));
    await waitFor(() => expect(rows()).toHaveLength(6));
    expect(screen.getByRole("link", { name: "Product 2" })).toBeInTheDocument();
  });

  it("shows a product at a glance while its name is hovered or focused", async () => {
    const { requests } = fakeCatalogApi(many(3));
    renderApp("/catalog");
    const link = await screen.findByRole("link", { name: "Product 2" });
    const sent = requests.length;

    await userEvent.hover(link);
    const card = await screen.findByRole("tooltip");
    expect(card).toHaveTextContent("Made-up product number 2.");
    expect(card).toHaveTextContent("Catalog page 2");
    await userEvent.hover(card); // the mouse can move onto it
    await new Promise((resolve) => setTimeout(resolve, 200)); // longer than hiding takes
    expect(card).toBeInTheDocument();
    await userEvent.unhover(card);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());

    link.focus();
    expect(await screen.findByRole("tooltip")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(requests).toHaveLength(sent); // the list already has it all
  });

  it("doesn't show a card when the mouse only passes over", async () => {
    fakeCatalogApi(many(3));
    renderApp("/catalog");
    const link = await screen.findByRole("link", { name: "Product 2" });

    await userEvent.hover(link);
    await userEvent.unhover(link);
    await new Promise((resolve) => setTimeout(resolve, 350)); // longer than showing takes

    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("says when nothing matches, and clears the search", async () => {
    fakeCatalogApi(many(3));
    renderApp("/catalog?q=NOPE-1");

    expect(
      await screen.findByRole("heading", { name: "Nothing matches “NOPE-1”" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));

    expect(await screen.findByRole("link", { name: "Product 1" })).toBeInTheDocument();
    expect(screen.getByLabelText("Find a product")).toHaveValue("");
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

    await pickAction("Product 2", "Delete");
    const dialog = screen.getByRole("dialog", { name: "Delete Product 2?" });
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete product" }));

    expect(await screen.findByText("Product 2 deleted.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(products.map((p) => p.sku)).toEqual(["SKU-1", "SKU-3"]);
  });

  it("moves through a row's actions with the keyboard, and gives focus back", async () => {
    fakeCatalogApi(many(2));
    renderApp("/catalog");
    const button = await screen.findByRole("button", { name: "Actions for Product 1" });
    const action = (name: string) => screen.getByRole("menuitem", { name });

    button.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(action("Edit")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(action("Delete")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(action("Edit")).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(button).toHaveFocus();

    await userEvent.keyboard("{Enter}{End}{Enter}");
    const dialog = screen.getByRole("dialog", { name: "Delete Product 1?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(button).toHaveFocus();
  });

  it("closes a row's actions with a click elsewhere or on the button again", async () => {
    fakeCatalogApi(many(2));
    renderApp("/catalog");
    const button = await screen.findByRole("button", { name: "Actions for Product 1" });

    await userEvent.click(button);
    await userEvent.click(screen.getByRole("heading", { name: "Catalog" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    await userEvent.click(button);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await userEvent.click(button);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes the delete dialog with Escape, deleting nothing", async () => {
    const { products } = fakeCatalogApi(many(2));
    renderApp("/catalog");
    await screen.findByRole("link", { name: "Product 1" });

    await pickAction("Product 1", "Delete");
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

  it("shows what the list had at once, then what the server says now", async () => {
    const { products, fetchMock } = fakeCatalogApi(many(2));
    renderApp("/catalog");
    const link = await screen.findByRole("link", { name: "Product 1" });
    const answer = fetchMock.getMockImplementation()!;
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    fetchMock.mockImplementation(async (url, init) => {
      if (String(url).includes(products[0]!.id)) await held;
      return answer(url, init);
    });

    await userEvent.click(link);

    expect(screen.getByRole("heading", { name: "Product 1" })).toBeInTheDocument();
    expect(screen.getByText("Made-up product number 1.")).toBeInTheDocument();

    products[0] = makeProduct(1, { name: "Renamed elsewhere" });
    release();
    expect(await screen.findByRole("heading", { name: "Renamed elsewhere" })).toBeInTheDocument();
  });

  it("shows not found when a product in the list was deleted elsewhere", async () => {
    const { products } = fakeCatalogApi(many(2));
    renderApp("/catalog");
    const link = await screen.findByRole("link", { name: "Product 1" });
    products.shift();

    await userEvent.click(link);

    expect(await screen.findByText("This product isn't in the catalog")).toBeInTheDocument();
  });

  it("shows the product's catalog page in the screen", async () => {
    // jsdom has no PDF viewer; pretend the browser has one.
    vi.stubGlobal("navigator", Object.create(navigator, { pdfViewerEnabled: { value: true } }));
    fakeCatalogApi([makeProduct(4)]);
    renderApp(`/catalog/products/${makeProduct(4).id}`);

    expect(await screen.findByTitle("catalog.pdf, page 4")).toHaveAttribute(
      "src",
      "/api/v1/products/catalog-pdf#page=4&navpanes=0&view=FitH&toolbar=0",
    );
    vi.unstubAllGlobals();
  });

  it("offers up to four others from the same category, never itself", async () => {
    fakeCatalogApi(many(14)); // odd ones are Lifting
    const router = renderApp(`/catalog/products/${makeProduct(3).id}`);

    const similar = await screen.findByRole("region", { name: "More in Lifting" });
    const names = within(similar).getAllByRole("listitem");
    expect(names.map((li) => li.querySelector("strong")?.textContent)).toEqual([
      "Product 1",
      "Product 5",
      "Product 7",
      "Product 9",
    ]);

    await userEvent.click(within(similar).getByRole("link", { name: /Product 5/ }));
    expect(await screen.findByRole("heading", { name: "Product 5" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/catalog/products/${makeProduct(5).id}`);
  });

  it("leaves similar products out when it is alone in its category", async () => {
    const { requests } = fakeCatalogApi([makeProduct(1), makeProduct(2)]);
    renderApp(`/catalog/products/${makeProduct(1).id}`);
    await screen.findByRole("heading", { name: "Product 1" });
    await waitFor(() => expect(requests.some((r) => r.search.has("category"))).toBe(true));
    expect(screen.queryByText("More in Lifting")).not.toBeInTheDocument();
  });

  it("says a product added in the app has no page", async () => {
    fakeCatalogApi([makeProduct(1, { page: null })]);
    renderApp(`/catalog/products/${makeProduct(1).id}`);

    expect(await screen.findByText("Added in the app")).toBeInTheDocument();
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
    expect(await screen.findByText("Product 1 deleted.")).toBeInTheDocument();
  });
});

describe("add product", () => {
  async function openForm() {
    await userEvent.click(await screen.findByRole("button", { name: "Add product" }));
    return screen.getByRole("dialog", { name: "Add a product" });
  }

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

    await openForm();
    // An overlay, not a page: the address doesn't change.
    expect(router.state.location).toMatchObject({ pathname: "/catalog", search: "?page=2" });
    expect(screen.getByRole("link", { name: "Product 11" })).toBeInTheDocument();
    expect(screen.getByLabelText("SKU")).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location).toMatchObject({ pathname: "/catalog", search: "?page=2" });
    expect(screen.getByRole("button", { name: "Add product" })).toHaveFocus();
  });

  it("isn't closed by accident once something is typed, only by its buttons", async () => {
    fakeCatalogApi(many(2));
    renderApp("/catalog");
    const dialog = await openForm();
    await fillIn({ SKU: "PRS-20" });

    await userEvent.keyboard("{Escape}");
    await userEvent.click(dialog.parentElement!); // outside the bubble
    await new Promise((resolve) => setTimeout(resolve, 300)); // longer than closing takes
    expect(screen.getByLabelText("SKU")).toHaveValue("PRS-20");

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("adds a product and opens it", async () => {
    const { requests } = fakeCatalogApi(many(2));
    const router = renderApp("/catalog");
    await openForm();

    await fillIn(PRESS);
    expect(
      screen.getByText(/^Hydraulic Workshop Press\. Workshop\. Force 20 t/),
    ).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Add product" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Hydraulic Workshop Press" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toMatch(/^\/catalog\/products\/.+/);
    expect(screen.getByText("Hydraulic Workshop Press added.")).toBeInTheDocument();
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
    renderApp("/catalog");
    await openForm();

    await fillIn({ ...PRESS, SKU: "PRS 20", Name: "" });
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Add product" }),
    );

    expect(screen.getByText(/Use letters, digits and hyphens only/)).toBeInTheDocument();
    expect(screen.getByText("Give the product a name.")).toBeInTheDocument();
    expect(screen.getByLabelText("SKU")).toHaveFocus();
    expect(requests.some((r) => r.method === "POST")).toBe(false);
  });

  it("puts sku_taken under the SKU, with a link to the product that has it", async () => {
    fakeCatalogApi([makeProduct(1, { sku: "PRS-20" })]);
    renderApp("/catalog");
    await openForm();

    await fillIn(PRESS);
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Add product" }),
    );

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
  async function rename(dialog: HTMLElement, name: string) {
    await userEvent.clear(within(dialog).getByLabelText("Name"));
    await userEvent.type(within(dialog).getByLabelText("Name"), name);
    await userEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));
  }
  const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  it("opens over the list, sends only what changed, and stays on the list", async () => {
    const { requests } = fakeCatalogApi(many(12));
    const router = renderApp("/catalog?page=2");
    await pickAction("Product 11", "Edit");
    const dialog = screen.getByRole("dialog", { name: "Edit Product 11" });
    expect(within(dialog).getByRole("button", { name: "Save changes" })).toBeDisabled();

    await rename(dialog, "Renamed product");

    expect(await screen.findByText("Changes saved.")).toBeInTheDocument();
    await closed();
    expect(await screen.findByRole("link", { name: "Renamed product" })).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: "/catalog", search: "?page=2" });
    const patch = requests.find((r) => r.method === "PATCH");
    expect(patch?.body).toEqual({ name: "Renamed product" });
  });

  it("opens over the product's own screen, which shows the change", async () => {
    fakeCatalogApi([makeProduct(1)]);
    const router = renderApp(`/catalog/products/${makeProduct(1).id}`);
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));

    await rename(screen.getByRole("dialog", { name: "Edit Product 1" }), "Renamed product");

    await closed();
    expect(screen.getByRole("heading", { name: "Renamed product" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/catalog/products/${makeProduct(1).id}`);
  });

  it("closes when its link opens the product that has the SKU", async () => {
    fakeCatalogApi([makeProduct(1), makeProduct(2)]);
    renderApp(`/catalog/products/${makeProduct(1).id}`);
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    const sku = within(screen.getByRole("dialog")).getByLabelText("SKU");
    await userEvent.clear(sku);
    await userEvent.type(sku, "SKU-2");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await userEvent.click(await screen.findByRole("link", { name: "View it" }));

    expect(await screen.findByRole("heading", { name: "Product 2" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says so when the product was deleted meanwhile", async () => {
    const { products } = fakeCatalogApi(many(2));
    renderApp("/catalog");
    await pickAction("Product 1", "Edit");
    products.shift(); // someone else deletes it

    await rename(screen.getByRole("dialog"), "Renamed product");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Not saved. This product has been deleted since you opened it.",
    );
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Product 1" })).not.toBeInTheDocument(),
    );
  });
});
