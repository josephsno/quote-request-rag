import { useState } from "react";
import { RouterProvider } from "react-router";

import { AppProvider } from "@/app/provider";
import { makeRouter } from "@/app/router";

export function App() {
  const [router] = useState(makeRouter);
  return (
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  );
}
