/**
 * The one way the app calls the backend. It adds the /api/v1 base, sends and reads JSON,
 * and turns every failure into an ApiError carrying the backend's `error.code`, so screens
 * can decide what to show from the code alone.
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

function isErrorBody(data: unknown): data is ApiErrorBody {
  const error = (data as ApiErrorBody | null)?.error;
  return typeof error?.code === "string" && typeof error.message === "string";
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const { query, body, signal } = options;
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = { Accept: "application/json" };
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

  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, isErrorBody(data) ? data.error : UNREADABLE_ANSWER);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, "body">) =>
    request<T>("GET", path, options),
  post: <T>(path: string, options?: RequestOptions) => request<T>("POST", path, options),
  patch: <T>(path: string, options?: RequestOptions) => request<T>("PATCH", path, options),
  delete: <T = void>(path: string, options?: Omit<RequestOptions, "body">) =>
    request<T>("DELETE", path, options),
};
