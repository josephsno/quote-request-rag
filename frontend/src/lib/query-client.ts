/** The TanStack Query client the whole app shares: how long data stays fresh, and what to retry. */
import { QueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-client";

/** Retry what may pass on a second try (network, 5xx), never a 4xx: asking again won't change it. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 2;
}

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  });
}
