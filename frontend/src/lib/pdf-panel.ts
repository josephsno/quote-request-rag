/**
 * Which PDF page is open beside the screen, if any. Call openPdfPage() from anywhere;
 * <PdfPanel/> shows it. One at a time, so opening another page replaces the first.
 */

export interface PdfPage {
  /** The PDF's address, without a page. */
  url: string;
  /** The file's name, for the panel's title. */
  name: string;
  /** Counted from 1. */
  page: number;
}

let open: PdfPage | null = null;
const listeners = new Set<() => void>();

function set(next: PdfPage | null) {
  open = next;
  for (const listener of listeners) listener();
}

export function openPdfPage(page: PdfPage): void {
  set(page);
}

export function closePdfPage(): void {
  if (open) set(null);
}

/** For useSyncExternalStore. */
export function subscribeToPdfPage(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPdfPage(): PdfPage | null {
  return open;
}

/** The address that opens the PDF at its page, as every browser's PDF viewer reads it. */
export function pdfPageHref({ url, page }: PdfPage): string {
  return `${url}#page=${page}`;
}
