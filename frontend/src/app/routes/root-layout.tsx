import { useEffect } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router";

import { AppShell } from "@/components/layout/app-shell";
import { PdfPanel } from "@/components/ui/pdf-panel";
import { Toaster } from "@/components/ui/toaster";
import { ApiStatus } from "@/features/health/components/api-status";
import { closePdfPage } from "@/lib/pdf-panel";

/** The layout route: the shell, with the API status, around whichever screen is open, the PDF panel and the toasts. */
export function RootLayout() {
  const { pathname } = useLocation();
  useEffect(() => closePdfPage, [pathname]); // the page belongs to the screen that opened it

  return (
    <AppShell headerEnd={<ApiStatus />}>
      <Outlet />
      <PdfPanel />
      <Toaster />
      {/* A new screen starts at its top; Back returns to where the person was. */}
      <ScrollRestoration />
    </AppShell>
  );
}
