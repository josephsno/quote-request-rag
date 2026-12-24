import { ApiError } from "@/lib/api-client";

/** True when a product can't exist: deleted (not_found), or the id in the URL isn't a UUID. */
export function isMissing(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.code === "not_found" || error.code === "invalid_request")
  );
}
