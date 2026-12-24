/** Test helpers that answer fetch the way the backend would, so tests never need a server. */
import { vi } from "vitest";

/** A JSON response, such as `jsonResponse({ items: [] })` or `jsonResponse(body, 404)`. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** The backend's error shape, with the given code and status. */
export function errorResponse(
  status: number,
  code: string,
  message = "Something is wrong.",
): Response {
  return jsonResponse({ error: { code, message, details: [] } }, status);
}

/** Replaces fetch for this test with one that calls `answer` for each request. */
export function mockFetch(
  answer: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(answer(String(input), init)),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
