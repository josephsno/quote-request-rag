/**
 * POST /api/v1/quotes/text and /api/v1/quotes/file: turn a request into ranked products.
 * Fails with invalid_request, unreadable_file, request_too_long, file_too_large or ai_unavailable.
 */
import { useMutation } from "@tanstack/react-query";

import type { QuoteRequest, QuoteResponse } from "@/features/quotes/types";
import { api } from "@/lib/api-client";

export function createQuote(request: QuoteRequest): Promise<QuoteResponse> {
  if (request.kind === "text") {
    return api.post<QuoteResponse>("/quotes/text", { body: { text: request.text } });
  }
  const form = new FormData();
  form.append("file", request.file, request.file.name);
  return api.post<QuoteResponse>("/quotes/file", { body: form });
}

/** Not cached: every quote is a new answer, so this is a mutation, not a query. */
export function useCreateQuote() {
  return useMutation({ mutationFn: createQuote });
}
