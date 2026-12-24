/** Dates from the API are UTC ("...Z"). These show them in the person's own time zone and language. */

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const DATE_TIME = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** "24 Dec 2026" */
export function formatDate(iso: string): string {
  return DATE.format(new Date(iso));
}

/** "24 Dec 2026, 09:40" */
export function formatDateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso));
}
