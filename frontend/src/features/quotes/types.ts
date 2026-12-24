/** A quote as the API sends it (backend/app/quotes/schemas.py). Fields stay snake_case. */

/** Where a match came from. Both null for a product added in the app, not imported from the PDF. */
export interface Source {
  document: string | null;
  page: number | null;
  /** The product's specs, as search read them. */
  excerpt: string;
}

export interface Match {
  /** For /catalog/products/:id. */
  product_id: string | null;
  sku: string;
  name: string;
  category: string;
  description: string;
  /** Only means something next to the other scores of the same item. */
  score: number;
  /** Sizes the customer asked for that this product lacks, such as "800 mm". */
  missing_specs: string[];
  source: Source;
}

export interface ItemResult {
  description: string;
  quantity: number | null;
  status: "matched" | "needs_review";
  /** Best first, at most three. */
  matches: Match[];
}

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  embedding_tokens: number;
  /** Null in offline mode, or when prices aren't configured. */
  estimated_cost_usd: number | null;
}

export interface QuoteResponse {
  mode: "openai" | "offline";
  company: string | null;
  contact_email: string | null;
  needed_by: string | null;
  items: ItemResult[];
  /** Email attachments that could not be read, by file name. They may ask for more products. */
  unread_attachments: string[];
  latency_ms: number;
  usage: Usage;
}

/** What POST /quotes/summary takes: the results, cut down to what a summary needs. */
export interface SummaryRequest {
  company: string | null;
  needed_by: string | null;
  items: {
    description: string;
    quantity: number | null;
    status: ItemResult["status"];
    best: { sku: string; name: string; missing_specs: string[] } | null;
  }[];
}

/** What the person sends: pasted text, or a file. */
export type QuoteRequest = { kind: "text"; text: string } | { kind: "file"; file: File };
