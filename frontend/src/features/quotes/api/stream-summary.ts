import { api } from "@/lib/api-client";
import type { QuoteResponse, SummaryRequest, Usage } from "@/features/quotes/types";

/** The results, cut down to what the summary needs: each item's best product only. */
export function toSummaryRequest(response: QuoteResponse): SummaryRequest {
  return {
    company: response.company,
    needed_by: response.needed_by,
    items: response.items.map((item) => {
      const best = item.matches[0];
      return {
        description: item.description,
        quantity: item.quantity,
        status: item.status,
        best: best ? { sku: best.sku, name: best.name, missing_specs: best.missing_specs } : null,
      };
    }),
  };
}

/**
 * POST /quotes/summary. Calls `onText` with each piece of the summary as it is written,
 * and resolves with the tokens used once it's finished. Throws ApiError on failure.
 */
export async function streamSummary(
  response: QuoteResponse,
  onText: (text: string) => void,
  signal?: AbortSignal,
): Promise<Usage | null> {
  for await (const { event, data } of api.stream("/quotes/summary", {
    body: toSummaryRequest(response),
    signal,
  })) {
    if (event === "delta") onText((data as { text: string }).text);
    if (event === "done") return (data as { usage: Usage }).usage;
  }
  return null;
}
