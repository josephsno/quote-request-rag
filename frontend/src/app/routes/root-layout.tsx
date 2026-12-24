import { Outlet } from "react-router";

import { AppShell } from "@/components/layout/app-shell";
import { Toaster } from "@/components/ui/toaster";
import { ApiStatus } from "@/features/health/components/api-status";

/** The layout route: the shell, with the API status, around whichever screen is open, and the toasts. */
export function RootLayout() {
  return (
    <AppShell headerEnd={<ApiStatus />}>
      <Outlet />
      <Toaster />
    </AppShell>
  );
}
