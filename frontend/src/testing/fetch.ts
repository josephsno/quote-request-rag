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

/** A server-sent event, as `[event, data]`. */
export type SentEvent = [event: string, data: unknown];

function encodeEvent([event, data]: SentEvent): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/** A text/event-stream response that sends these events, then ends. */
export function eventStreamResponse(events: SentEvent[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const event of events) controller.enqueue(encodeEvent(event));
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
}

/**
 * A text/event-stream response the test feeds by hand, to check what the screen shows
 * part way: `send(["delta", { text: "Hi" }])`, then `end()` or `cut()`.
 */
export function controlledEventStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  return {
    response: new Response(body, { headers: { "Content-Type": "text/event-stream" } }),
    send: (event: SentEvent) => controller.enqueue(encodeEvent(event)),
    end: () => controller.close(),
    cut: () => controller.error(new TypeError("network error")),
  };
}
