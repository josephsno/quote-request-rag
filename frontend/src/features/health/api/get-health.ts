/** GET /api/v1/health: is the API up, and is it matching with OpenAI or offline? */
import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api-client";

export interface Health {
  status: "ok";
  mode: "openai" | "offline";
  products: number;
  /** False when the last catalog change could not be added to the search yet. */
  search_up_to_date: boolean;
}

export const healthKeys = {
  all: ["health"] as const,
};

export function getHealth(signal?: AbortSignal): Promise<Health> {
  return api.get<Health>("/health", { signal });
}

export function useHealth() {
  return useQuery({
    queryKey: healthKeys.all,
    queryFn: ({ signal }) => getHealth(signal),
    refetchInterval: 60_000,
  });
}
