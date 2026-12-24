import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PdfPageLink } from "@/components/ui/pdf-page-link";
import { PdfPanel } from "@/components/ui/pdf-panel";

/** jsdom has no PDF viewer; pretend the browser has one, or not. */
function setPdfViewer(enabled: boolean) {
  Object.defineProperty(navigator, "pdfViewerEnabled", { value: enabled, configurable: true });
}

function show() {
  render(
    <>
      <PdfPageLink url="/api/v1/x" name="catalog.pdf" page={4} />
      <PdfPageLink url="/api/v1/x" name="catalog.pdf" page={7} />
      <PdfPanel />
    </>,
  );
}

const link = (page: number) => screen.getByRole("link", { name: `catalog.pdf · page ${page}` });

beforeEach(() => setPdfViewer(true));
afterEach(() => vi.unstubAllGlobals());

describe("a PDF page link", () => {
  it("opens the page beside the screen, and another link replaces it", async () => {
    show();
    await userEvent.click(link(4));

    expect(screen.getByRole("dialog", { name: "catalog.pdf · page 4" })).toBeInTheDocument();
    expect(screen.getByTitle("catalog.pdf · page 4")).toHaveAttribute(
      "src",
      "/api/v1/x#page=4&navpanes=0&view=FitH",
    );
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();

    await userEvent.click(link(7));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByTitle("catalog.pdf · page 7")).toBeInTheDocument();
  });

  it("closes with Escape or Close, and gives focus back to the link", async () => {
    show();
    await userEvent.click(link(4));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(link(4)).toHaveFocus();

    await userEvent.click(link(4));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each([
    ["the browser has no PDF viewer", () => setPdfViewer(false)],
    ["the screen is a phone's", () => vi.stubGlobal("innerWidth", 390)],
  ])("stays a plain link to a new tab when %s", async (_, arrange) => {
    arrange();
    show();
    await userEvent.click(link(4));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(link(4)).toHaveAttribute("href", "/api/v1/x#page=4");
    expect(link(4)).toHaveAttribute("target", "_blank");
  });
});
