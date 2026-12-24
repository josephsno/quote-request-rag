import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { PageHead } from "@/components/layout/page-head";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useCreateQuote } from "@/features/quotes/api/create-quote";
import { QuoteHelp } from "@/features/quotes/components/quote-help";
import { QuoteProgress } from "@/features/quotes/components/quote-progress";
import { RequestForm } from "@/features/quotes/components/request-form";
import {
  saveDraft,
  saveResult,
  useQuoteSession,
  type QuoteDraft,
} from "@/features/quotes/stores/quote-session";
import type { QuoteRequest } from "@/features/quotes/types";
import { checkFile, checkText } from "@/features/quotes/utils/quote-rules";
import { SAMPLES, type SampleName } from "@/features/quotes/utils/samples";
import { ApiError } from "@/lib/api-client";

import styles from "./quotes.module.css";

/** Answers faster than this go straight to the results, without flashing the progress screen. */
export const PROGRESS_DELAY_MS = 400;

/** Errors about the request itself: shown on the text box or the drop zone, not as a banner. */
const REQUEST_ERRORS = ["invalid_request", "unreadable_file", "file_too_large", "request_too_long"];

/** /quotes/new: paste or upload a request, then find its products. */
export function QuoteNewRoute() {
  const { draft } = useQuoteSession();
  const quote = useCreateQuote();
  const navigate = useNavigate();
  // The browser's checks run once Find products is pressed, and again on every change after.
  const [attempted, setAttempted] = useState(false);

  // The progress screen shows only once a request has run for PROGRESS_DELAY_MS. Keyed to when
  // it was sent, so a new request starts hidden again without resetting state by hand.
  const [slowSince, setSlowSince] = useState(0);
  useEffect(() => {
    if (!quote.isPending) return;
    const sentAt = quote.submittedAt;
    const timer = setTimeout(() => setSlowSince(sentAt), PROGRESS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [quote.isPending, quote.submittedAt]);
  const showProgress = quote.isPending && slowSince === quote.submittedAt;

  const error = quote.error;
  const requestError =
    error instanceof ApiError && REQUEST_ERRORS.includes(error.code) ? error.message : null;
  const textError =
    (attempted && draft.tab === "text" && checkText(draft.text)) ||
    (draft.tab === "text" ? requestError : null);
  const fileError =
    (draft.file && checkFile(draft.file)) ||
    (attempted && draft.tab === "file" && !draft.file && "Choose a file first.") ||
    (draft.tab === "file" ? requestError : null);

  function change(next: QuoteDraft) {
    saveDraft(next);
    setAttempted(false);
    if (quote.error) quote.reset(); // an API error was about what was there before
  }

  function submit() {
    setAttempted(true);
    let request: QuoteRequest;
    if (draft.tab === "text") {
      if (checkText(draft.text)) return;
      request = { kind: "text", text: draft.text };
    } else {
      if (!draft.file || checkFile(draft.file)) return;
      request = { kind: "file", file: draft.file };
    }
    quote.mutate(request, {
      onSuccess: (response) => {
        const sourceLabel = request.kind === "file" ? request.file.name : "pasted text";
        saveResult({ response, sourceLabel });
        void navigate("/quotes/result");
      },
    });
  }

  function fillSample(name: SampleName) {
    change({ ...draft, tab: "text", text: SAMPLES[name].text });
  }

  const form = (
    <div className={styles.split}>
      <div className={styles.stack}>
        {error && !requestError && (
          <Alert
            tone="danger"
            title={
              error instanceof ApiError && error.code === "ai_unavailable"
                ? "The AI service failed. Please try again."
                : "The request couldn't be matched."
            }
            action={<Button onClick={submit}>Try again</Button>}
          >
            {error instanceof ApiError && error.code !== "ai_unavailable" && `${error.message} `}
            Your request is still here. Nothing was lost.
          </Alert>
        )}
        <RequestForm
          draft={draft}
          pending={quote.isPending}
          textError={textError || null}
          fileError={fileError || null}
          onChange={change}
          onSubmit={submit}
        />
      </div>
      <QuoteHelp onSample={fillSample} disabled={quote.isPending} />
    </div>
  );

  return (
    <>
      <PageHead
        title={showProgress ? "Matching your request…" : "New quote"}
        description={
          showProgress
            ? undefined
            : "Paste a customer's request or upload it. You get the matching catalog products, each with the page it came from."
        }
      />
      {showProgress ? <QuoteProgress fromFile={draft.tab === "file"} /> : form}
    </>
  );
}
