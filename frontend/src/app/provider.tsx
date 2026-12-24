import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { makeQueryClient } from "@/lib/query-client";

interface AppProviderProps {
  children: ReactNode;
  /** Tests pass their own client, so no cached data leaks from one test to the next. */
  queryClient?: QueryClient;
}

/** Everything every screen needs around it. */
export function AppProvider({ children, queryClient }: AppProviderProps) {
  const [client] = useState(() => queryClient ?? makeQueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
