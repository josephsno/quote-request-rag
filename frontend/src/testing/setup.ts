/** Runs before every test file: adds the DOM matchers and cleans the page between tests. */
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import { setTypewriter } from "@/hooks/use-typewriter";
import { closePdfPage } from "@/lib/pdf-panel";
import { clearToasts } from "@/lib/toast";

// Show streamed text as it arrives; use-typewriter.test.ts turns typing back on for itself.
setTypewriter(false);

afterEach(() => {
  cleanup();
  clearToasts();
  closePdfPage();
});
