import { useEffect, useId, useRef, useSyncExternalStore } from "react";

import { closePdfPage, getPdfPage, pdfPageHref, subscribeToPdfPage } from "@/lib/pdf-panel";

import { Button } from "./button";
import styles from "./pdf-panel.module.css";

/** Hides the viewer's thumbnails and fits the page to the width, so the text is readable. */
const PANEL_VIEW = "&navpanes=0&view=FitH";

/**
 * Shows the page from openPdfPage() at the right of the screen. The screen stays usable, so a
 * person can compare the two. Escape or Close shuts it. Put it once in the layout.
 */
export function PdfPanel() {
  const pdf = useSyncExternalStore(subscribeToPdfPage, getPdfPage);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!pdf) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePdfPage();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus(); // give focus back to the link that opened it
    };
  }, [pdf]);

  if (!pdf) return null;
  const href = pdfPageHref(pdf);
  const title = `${pdf.name} · page ${pdf.page}`;
  return (
    <aside className={styles.panel} role="dialog" aria-labelledby={titleId}>
      <div className={styles.head}>
        <h2 id={titleId}>{title}</h2>
        <a href={href} target="_blank" rel="noreferrer">
          Open in a new tab
        </a>
        <Button ref={closeRef} size="sm" onClick={closePdfPage}>
          Close
        </Button>
      </div>
      {/* A new key loads the viewer again: changing only #page would not move it. */}
      <iframe key={href} className={styles.page} src={`${href}${PANEL_VIEW}`} title={title} />
    </aside>
  );
}
