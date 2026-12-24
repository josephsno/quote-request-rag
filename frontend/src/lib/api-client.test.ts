import { describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/lib/api-client";
import { shouldRetry } from "@/lib/query-client";
import {
  controlledEventStream,
  errorResponse,
  eventStreamResponse,
  jsonResponse,
  mockFetch,
} from "@/testing/fetch";

describe("api client", () => {
  it("adds the API base and leaves empty query values out", async () => {
    const fetchMock = mockFetch(() => jsonResponse({ items: [], total: 0, limit: 20, offset: 0 }));

    await api.get("/products", { query: { category: "", sku: undefined, limit: 20, offset: 0 } });

    expect(fetchMock).toHaveBeenCalledWith("/api/v1/products?limit=20&offset=0", expect.anything());
  });

  it("sends a body as JSON", async () => {
    const fetchMock = mockFetch(() => jsonResponse({ id: "1" }, 201));

    await api.post("/products", { body: { sku: "HLM-WHT" } });

    const init = fetchMock.mock.calls[0]![1]!;
    expect(init.body).toBe('{"sku":"HLM-WHT"}');
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });
  });

  it("sends FormData as it is, so the browser sets the multipart boundary", async () => {
    const fetchMock = mockFetch(() => jsonResponse({ items: [] }));
    const form = new FormData();
    form.append("file", new Blob(["5 helmets"]), "request.txt");

    await api.post("/quotes/file", { body: form });

    const init = fetchMock.mock.calls[0]![1]!;
    expect(init.body).toBe(form);
    expect(init.headers).not.toHaveProperty("Content-Type");
  });

  it("returns nothing for 204 No Content", async () => {
    mockFetch(() => new Response(null, { status: 204 }));

    await expect(api.delete("/products/1")).resolves.toBeUndefined();
  });

  it("turns an error response into an ApiError with the backend's code", async () => {
    mockFetch(() =>
      errorResponse(409, "sku_taken", "Another product already has the SKU HLM-WHT."),
    );

    const error = await api.post("/products", { body: {} }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: "sku_taken",
      message: "Another product already has the SKU HLM-WHT.",
      details: [],
    });
  });

  it("reports an answer it can't read as internal_error", async () => {
    mockFetch(() => new Response("<html>Bad gateway</html>", { status: 502 }));

    await expect(api.get("/health")).rejects.toMatchObject({ status: 502, code: "internal_error" });
  });

  it("reports an unreachable server as network_error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );

    await expect(api.get("/health")).rejects.toMatchObject({ status: 0, code: "network_error" });
  });

  it("passes a cancelled request on as it is, not as an error to show", async () => {
    const controller = new AbortController();
    controller.abort();
    const aborted = new DOMException("Aborted", "AbortError");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(aborted)),
    );

    await expect(api.get("/health", { signal: controller.signal })).rejects.toBe(aborted);
  });
});

describe("api.stream", () => {
  async function collect(path = "/quotes/summary") {
    const events = [];
    for await (const event of api.stream(path, { body: { a: 1 } })) events.push(event);
    return events;
  }

  it("yields each event as it arrives, and stops at done", async () => {
    const fetchMock = mockFetch(() =>
      eventStreamResponse([
        ["delta", { text: "Hi" }],
        ["delta", { text: " there" }],
        ["done", { usage: null }],
      ]),
    );

    expect(await collect()).toEqual([
      { event: "delta", data: { text: "Hi" } },
      { event: "delta", data: { text: " there" } },
      { event: "done", data: { usage: null } },
    ]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/v1/quotes/summary");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("Accept")).toBe("text/event-stream");
  });

  it("puts events split across chunks back together", async () => {
    const encoder = new TextEncoder();
    const parts = ['event: delta\ndata: {"te', 'xt": "Hi"}\n', "\nevent: done\ndata: {}\n\n"];
    mockFetch(
      () =>
        new Response(
          new ReadableStream({
            start(controller) {
              for (const part of parts) controller.enqueue(encoder.encode(part));
              controller.close();
            },
          }),
        ),
    );

    expect(await collect()).toEqual([
      { event: "delta", data: { text: "Hi" } },
      { event: "done", data: {} },
    ]);
  });

  it("throws an error event as an ApiError with the backend's code", async () => {
    mockFetch(() =>
      eventStreamResponse([
        ["delta", { text: "Hi" }],
        ["error", { error: { code: "ai_unavailable", message: "The AI failed.", details: [] } }],
      ]),
    );

    await expect(collect()).rejects.toMatchObject({
      code: "ai_unavailable",
      message: "The AI failed.",
    });
  });

  it("reports a stream that ends early, or is cut, as network_error", async () => {
    mockFetch(() => eventStreamResponse([["delta", { text: "Hi" }]]));
    await expect(collect()).rejects.toMatchObject({ code: "network_error", status: 0 });

    const stream = controlledEventStream();
    mockFetch(() => stream.response);
    const result = collect();
    stream.send(["delta", { text: "Hi" }]);
    stream.cut();
    await expect(result).rejects.toBeInstanceOf(ApiError);
  });

  it("reports an error status before the stream as usual", async () => {
    mockFetch(() => errorResponse(502, "ai_unavailable", "The AI failed."));
    await expect(collect()).rejects.toMatchObject({ code: "ai_unavailable", status: 502 });
  });
});

describe("shouldRetry", () => {
  const error = (status: number) => new ApiError(status, { code: "x", message: "x", details: [] });

  it("never retries a 4xx, since asking again won't change the answer", () => {
    expect(shouldRetry(0, error(404))).toBe(false);
    expect(shouldRetry(0, error(422))).toBe(false);
  });

  it("retries network failures and 5xx twice", () => {
    expect(shouldRetry(0, error(0))).toBe(true);
    expect(shouldRetry(1, error(502))).toBe(true);
    expect(shouldRetry(2, error(502))).toBe(false);
  });
});
