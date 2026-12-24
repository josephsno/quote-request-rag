/** Runs before every test file: adds the DOM matchers and cleans the page between tests. */
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import { setTypewriter } from "@/hooks/use-typewriter";
import { closePdfPage } from "@/lib/pdf-panel";
import { clearToasts } from "@/lib/toast";

// Show streamed text as it arrives; use-typewriter.test.ts turns typing back on for itself.
setTypewriter(false);

// jsdom has no layout, so nothing scrolls.
window.scrollTo = () => {};

// jsdom has no media queries. Screens are tested at desktop width.
window.matchMedia = (query) =>
  Object.assign(new EventTarget(), {
    matches: query.includes("min-width"),
    media: query,
  }) as MediaQueryList;

afterEach(() => {
  cleanup();
  clearToasts();
  closePdfPage();
});
