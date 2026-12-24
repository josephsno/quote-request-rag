/** Runs before every test file: adds the DOM matchers and cleans the page between tests. */
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import { clearToasts } from "@/lib/toast";

afterEach(() => {
  cleanup();
  clearToasts();
});
