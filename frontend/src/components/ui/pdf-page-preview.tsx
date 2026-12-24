import { useSyncExternalStore } from "react";

import { PdfPageLink } from "@/components/ui/pdf-page-link";
import { PDF_VIEW, pdfPageHref, type PdfPage } from "@/lib/pdf-panel";

import styles from "./pdf-page-preview.module.css";

/** Phones open PDFs in a tab of their own, and a page this small couldn't be read anyway. */
const WIDE = "(min-width: 761px)";

function subscribe(listener: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/**
 * A PDF page shown inside the screen, with a link to open it larger. Only the link is shown on
 * a phone, or in a browser with no PDF viewer.
 */
export function PdfPagePreview(pdf: PdfPage) {
  const wide = useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches);
  const href = pdfPageHref(pdf);
  return (
    <>
      <PdfPageLink {...pdf} />
      {wide && navigator.pdfViewerEnabled && (
        // A new key loads the viewer again: changing only #page would not move it.
        <iframe
          key={href}
          className={styles.page}
          src={`${href}${PDF_VIEW}&toolbar=0`}
          title={`${pdf.name}, page ${pdf.page}`}
          loading="lazy"
        />
      )}
    </>
  );
}
