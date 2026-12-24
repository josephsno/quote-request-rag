import { Link, Navigate, useNavigate } from "react-router";

import { PageHead } from "@/components/layout/page-head";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { usePrefetchProduct } from "@/features/catalog/api/get-product";
import { AiSummary } from "@/features/quotes/components/ai-summary";
import { QuoteItem } from "@/features/quotes/components/quote-item";
import { QuoteStatus } from "@/features/quotes/components/quote-status";
import { useQuoteSummary } from "@/features/quotes/hooks/use-quote-summary";
import {
  resetQuoteSession,
  saveDecision,
  useQuoteSession,
  type QuoteResult,
} from "@/features/quotes/stores/quote-session";
import type { QuoteResponse } from "@/features/quotes/types";
import {
  countDecisions,
  decisionFor,
  replyText,
  skuLines,
} from "@/features/quotes/utils/quote-decisions";
import { orderItems } from "@/features/quotes/utils/quote-rules";
import { toast } from "@/lib/toast";

import styles from "./quotes.module.css";

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast("Copying isn't allowed here. Select the text and copy it instead.");
  }
}

/** "From buyer@example.com · Example Garage Ltd · needed by 15 January", from what the request said. */
function requestedBy(response: QuoteResponse, sourceLabel: string) {
  const parts = [
    response.contact_email && (
      <>
        From <strong>{response.contact_email}</strong>
      </>
    ),
    response.company,
    response.needed_by && (
      <>
        needed by <strong>{response.needed_by}</strong>
      </>
    ),
  ].filter(Boolean);
  if (parts.length === 0) return `From ${sourceLabel}`;
  return parts.map((part, i) => (
    <span key={i}>
      {i > 0 && " · "}
      {part}
    </span>
  ));
}

/** The streamed summary. Its own component, so the hook only runs when there are results. */
function ResultSummary({ result }: { result: QuoteResult }) {
  const summary = useQuoteSummary(result);
  return (
    <AiSummary
      {...summary}
      mode={result.response.mode}
      outdated={Object.keys(result.decisions ?? {}).length > 0}
      onStop={summary.stop}
      onRetry={summary.retry}
      onCopy={(text) => void copy(text, "Copied the summary.")}
    />
  );
}

/**
 * /quotes/result: the last answer, needs-review items first, under a summary that is
 * written while the cards can already be used. The person settles each item, then copies the
 * reply. The answer is kept in memory
 * only, so after a refresh there is nothing to show and this goes back to New quote.
 */
export function QuoteResultRoute() {
  const { result } = useQuoteSession();
  const navigate = useNavigate();
  const prefetchProduct = usePrefetchProduct();
  if (!result) return <Navigate to="/quotes/new" replace />;

  const { response, sourceLabel, decisions = {} } = result;
  const items = orderItems(response.items);
  const review = countDecisions(response, decisions).undecided;
  const skus = skuLines(response, decisions);
  const skuCount = skus ? skus.split("\n").length : 0;

  function startOver() {
    resetQuoteSession();
    void navigate("/quotes/new");
  }

  const breadcrumb = (
    <>
      <Link to="/quotes/new">New quote</Link> / Results
    </>
  );

  const unread = response.unread_attachments;
  const unreadAlert = unread.length > 0 && (
    <Alert tone="review" title={`We couldn't read ${unread.join(", ")}.`}>
      {unread.length === 1 ? "It may be a scan" : "They may be scans"}. Open{" "}
      {unread.length === 1 ? "it" : "them"} yourself and check for more products.
    </Alert>
  );

  if (items.length === 0) {
    return (
      <>
        <PageHead title="No products found" breadcrumb={breadcrumb} />
        <div className={styles.stack}>
          {unreadAlert}
          <Card>
            <EmptyState
              icon="question"
              title="We couldn't find any products in this request"
              action={<ButtonLink to="/quotes/new">Edit the request</ButtonLink>}
            >
              It may not list products, or it may describe them in a way we don't recognise. Try
              putting each product on its own line, with a quantity.
            </EmptyState>
          </Card>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHead
        title={`${items.length} ${items.length === 1 ? "product" : "products"} requested`}
        breadcrumb={breadcrumb}
        description={requestedBy(response, sourceLabel)}
        actions={
          <>
            <Button
              disabled={skuCount === 0}
              onClick={() =>
                void copy(skus, `Copied ${skuCount} ${skuCount === 1 ? "SKU" : "SKUs"}.`)
              }
            >
              Copy SKUs
            </Button>
            <Button onClick={startOver}>New quote</Button>
            <Button
              variant="primary"
              disabled={review > 0}
              aria-describedby={review > 0 ? "items-left" : undefined}
              onClick={() => void copy(replyText(response, decisions), "Copied the reply.")}
            >
              Copy reply
            </Button>
          </>
        }
      />
      <div className={styles.stack}>
        <ResultSummary result={result} />
        <QuoteStatus response={response} decisions={decisions} hintId="items-left" />
        {unreadAlert}
        {response.mode === "offline" && (
          <Alert tone="info" title="Offline mode.">
            Matching uses keywords only, so different wording (“hard hats” for “safety helmet”) can
            be missed.
          </Alert>
        )}
        <div className={styles.items}>
          {items.map((item) => {
            const index = response.items.indexOf(item);
            const change = decisions[index];
            return (
              <QuoteItem
                key={index}
                item={item}
                decision={decisionFor(item, change)}
                choiceChanged={change?.choice !== undefined}
                onDecide={(next) => saveDecision(index, next)}
                onCopySku={(sku) => void copy(sku, `Copied ${sku}.`)}
                onApproach={prefetchProduct}
              />
            );
          })}
        </div>
      </div>
    </>
  );
}
