import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { healthKeys } from "@/features/health/api/get-health";

/**
 * After a catalog change, ask /health again: it says whether search took the change in.
 * Lives in app/ because it joins two features, which may not import each other.
 */
export function useRefreshHealth(): () => void {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: healthKeys.all });
  }, [queryClient]);
}
