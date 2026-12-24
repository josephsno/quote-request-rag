import type { MouseEvent } from "react";

import { Icon } from "@/components/ui/icon";
import { openPdfPage, pdfPageHref, type PdfPage } from "@/lib/pdf-panel";

import styles from "./pdf-page-link.module.css";

/** Narrower than this (a phone), a panel would cover the screen, so the PDF gets its own tab. */
const MIN_PANEL_WIDTH = 760;

/**
 * "catalog.pdf · page 4": opens that page beside the screen. It is a real link, so it opens
 * in a new tab with Ctrl-click, on a phone, or where the browser can't show PDFs in a page.
 */
export function PdfPageLink(pdf: PdfPage) {
  function onClick(event: MouseEvent) {
    const newTab = event.ctrlKey || event.metaKey || event.shiftKey;
    if (newTab || !navigator.pdfViewerEnabled || window.innerWidth <= MIN_PANEL_WIDTH) return;
    event.preventDefault();
    openPdfPage(pdf);
  }

  return (
    <a
      className={styles.link}
      href={pdfPageHref(pdf)}
      target="_blank"
      rel="noreferrer"
      onClick={onClick}
    >
      <Icon name="file" />
      <span className={styles.doc}>{pdf.name}</span> · page {pdf.page}
    </a>
  );
}
