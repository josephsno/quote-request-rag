/**
 * The one way the app calls the backend. It adds the /api/v1 base, sends and reads JSON
 * (or a stream of server-sent events), and turns every failure into an ApiError carrying the
 * backend's `error.code`, so screens can decide what to show from the code alone.
 */
import { env } from "@/config/env";
import type { ApiErrorBody, FieldProblem } from "@/types/api";

/** A failed API call. `code` is the backend's error.code, or one of the client's own below. */
export class ApiError extends Error {
  readonly code: string;
  /** The HTTP status, or 0 when the server could not be reached. */
  readonly status: number;
  readonly details: FieldProblem[];

  constructor(status: number, error: ApiErrorBody["error"]) {
    super(error.message);
    this.name = "ApiError";
    this.status = status;
    this.code = error.code;
    this.details = error.details;
  }
}

// The client's own codes, for failures the backend never got to answer.
const NETWORK_ERROR = {
  code: "network_error",
  message: "The server can't be reached. Check your connection and try again.",
  details: [],
};
const STREAM_CUT = {
  code: "network_error",
  message: "The connection was lost before the answer was finished.",
  details: [],
};
const UNREADABLE_ANSWER = {
  code: "internal_error",
  message: "Something went wrong on the server. Please try again.",
  details: [],
};

/** Query string values. Empty ones (undefined, null, "") are left out of the URL. */
export type Query = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  query?: Query;
  /** Sent as JSON, or as it is when it's FormData (a file upload). */
  body?: unknown;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const search = params.toString();
  return `${env.apiUrl}${path}${search ? `?${search}` : ""}`;
}

/** The address of a file the browser opens itself, in a link or a frame, such as a PDF. */
export function apiUrl(path: string): string {
  return buildUrl(path);
}

function isErrorBody(data: unknown): data is ApiErrorBody {
  const error = (data as ApiErrorBody | null)?.error;
  return typeof error?.code === "string" && typeof error.message === "string";
}

/** Sends the request; resolves with an ok response, or throws ApiError. */
async function send(
  method: string,
  path: string,
  options: RequestOptions,
  accept: string,
): Promise<Response> {
  const { query, body, signal } = options;
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = { Accept: accept };
  // The browser sets the multipart boundary itself, so FormData gets no Content-Type.
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error; // a cancelled request is not a failure to show
    throw new ApiError(0, NETWORK_ERROR);
  }

  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    throw new ApiError(response.status, isErrorBody(data) ? data.error : UNREADABLE_ANSWER);
  }
  return response;
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(method, path, options, "application/json");
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (data === null) throw new ApiError(response.status, UNREADABLE_ANSWER);
  return data as T;
}

/** One server-sent event, with its `data` parsed from JSON. */
export interface StreamEvent {
  event: string;
  data: unknown;
}

function parseEvent(block: string): StreamEvent | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
  }
  if (data.length === 0) return null;
  try {
    return { event, data: JSON.parse(data.join("\n")) as unknown };
  } catch {
    return null;
  }
}

/**
 * POSTs and yields the server-sent events of the answer as they arrive. Every stream of
 * ours ends with a `done` event, or an `error` event in the usual error format, which is
 * thrown as ApiError. A stream that stops before either throws `network_error`.
 */
async function* stream(path: string, options: RequestOptions = {}): AsyncGenerator<StreamEvent> {
  const response = await send("POST", path, options, "text/event-stream");
  if (!response.body) throw new ApiError(response.status, UNREADABLE_ANSWER);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      let chunk: ReadableStreamReadResult<string>;
      try {
        chunk = await reader.read();
      } catch (error) {
        if (options.signal?.aborted) throw error;
        throw new ApiError(0, STREAM_CUT);
      }
      if (chunk.done) break;
      buffer += chunk.value.replace(/\r\n/g, "\n");
      let end: number;
      while ((end = buffer.indexOf("\n\n")) !== -1) {
        const parsed = parseEvent(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
        if (!parsed) continue;
        if (parsed.event === "error") {
          throw new ApiError(
            response.status,
            isErrorBody(parsed.data) ? parsed.data.error : UNREADABLE_ANSWER,
          );
        }
        yield parsed;
        if (parsed.event === "done") return;
      }
    }
  } finally {
    reader.releaseLock();
    if (!options.signal?.aborted) void response.body.cancel().catch(() => undefined);
  }
  throw new ApiError(0, STREAM_CUT);
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, "body">) =>
    request<T>("GET", path, options),
  post: <T>(path: string, options?: RequestOptions) => request<T>("POST", path, options),
  patch: <T>(path: string, options?: RequestOptions) => request<T>("PATCH", path, options),
  delete: <T = void>(path: string, options?: Omit<RequestOptions, "body">) =>
    request<T>("DELETE", path, options),
  /** POST, answered with server-sent events: `for await (const e of api.stream(...))`. */
  stream: (path: string, options?: RequestOptions) => stream(path, options),
};
