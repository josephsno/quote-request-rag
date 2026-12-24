/**
 * Test helper: a small in-memory copy of the backend's /products endpoints, answering fetch
 * with the same shapes and error codes, so the catalog screens can be tested end to end.
 */
import type { Product } from "@/features/catalog/types";
import { errorResponse, jsonResponse, mockFetch } from "@/testing/fetch";

export interface SentRequest {
  method: string;
  path: string;
  search: URLSearchParams;
  body: unknown;
}

const HEALTH = { status: "ok", mode: "offline", search_up_to_date: true };

export function makeProduct(n: number, changes: Partial<Product> = {}): Product {
  return {
    id: `01a2a558-0000-7000-8000-${String(n).padStart(12, "0")}`,
    sku: `SKU-${n}`,
    name: `Product ${n}`,
    category: n % 2 ? "Lifting" : "Safety",
    specs: `Size ${n} mm`,
    description: `Made-up product number ${n}.`,
    page: n,
    created_at: "2026-12-24T09:00:00Z",
    updated_at: "2026-12-24T09:00:00Z",
    ...changes,
  };
}

/** Installs the fake for this test. Returns the products it holds and every request it got. */
export function fakeCatalogApi(initial: Product[]) {
  const products = [...initial];
  const requests: SentRequest[] = [];
  let next = initial.length + 1;

  const find = (id: string) => products.find((p) => p.id === id);
  const skuTaken = (sku: string, except?: string) =>
    products.some((p) => p.sku.toLowerCase() === sku.toLowerCase() && p.id !== except);

  const fetchMock = mockFetch((url, init) => {
    const { pathname, searchParams } = new URL(url, "http://app.test");
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    requests.push({ method, path: pathname, search: searchParams, body });
    const path = pathname.replace("/api/v1", "");

    if (path === "/health") return jsonResponse({ ...HEALTH, products: products.length });

    if (path === "/products/categories") {
      const counts = new Map<string, number>();
      for (const p of products) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
      const list = [...counts].map(([name, count]) => ({ name, products: count }));
      return jsonResponse(list.sort((a, b) => a.name.localeCompare(b.name)));
    }

    if (path === "/products" && method === "GET") {
      const category = searchParams.get("category")?.toLowerCase();
      const sku = searchParams.get("sku")?.toLowerCase();
      const words = (searchParams.get("q") ?? "").toLowerCase().split(/\s+/);
      const matching = products.filter(
        (p) =>
          words.every((w) =>
            `${p.sku}|${p.name}|${p.category}|${p.specs}`.toLowerCase().includes(w),
          ) &&
          (!category || p.category.toLowerCase() === category) &&
          (!sku || p.sku.toLowerCase() === sku),
      );
      const limit = Number(searchParams.get("limit") ?? 20);
      const offset = Number(searchParams.get("offset") ?? 0);
      return jsonResponse({
        items: matching.slice(offset, offset + limit),
        total: matching.length,
        limit,
        offset,
      });
    }

    if (path === "/products" && method === "POST") {
      if (skuTaken(body.sku)) {
        return errorResponse(
          409,
          "sku_taken",
          `A product with the SKU ${body.sku} already exists.`,
        );
      }
      const product = makeProduct(next++, { ...body, page: null });
      products.push(product);
      return jsonResponse(product, 201);
    }

    const match = /^\/products\/([^/]+)$/.exec(path);
    if (match) {
      const product = find(match[1]!);
      if (!product) return errorResponse(404, "not_found", "No product has that id.");
      if (method === "GET") return jsonResponse(product);
      if (method === "DELETE") {
        products.splice(products.indexOf(product), 1);
        return new Response(null, { status: 204 });
      }
      if (method === "PATCH") {
        if (body.sku && skuTaken(body.sku, product.id)) {
          return errorResponse(
            409,
            "sku_taken",
            `A product with the SKU ${body.sku} already exists.`,
          );
        }
        Object.assign(product, body, { updated_at: "2026-12-24T10:00:00Z" });
        return jsonResponse(product);
      }
    }
    return errorResponse(404, "not_found", "No such endpoint.");
  });

  return { products, requests, fetchMock };
}
