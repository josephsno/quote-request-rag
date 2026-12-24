import { useId, useState } from "react";
import { Link } from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { HoverCard } from "@/components/ui/hover-card";
import { Icon } from "@/components/ui/icon";
import { PdfPageLink } from "@/components/ui/pdf-page-link";
import { MatchPeek } from "@/features/quotes/components/match-peek";
import type { ItemResult, Match } from "@/features/quotes/types";
import { parseQuantity, type Decision } from "@/features/quotes/utils/quote-decisions";
import {
  allSizesMatch,
  matchesAreGuesses,
  reviewReason,
} from "@/features/quotes/utils/quote-rules";

import { CATALOG_PDF_URL } from "@/lib/catalog-pdf";

import styles from "./quote-item.module.css";

interface QuoteItemProps {
  item: ItemResult;
  decision: Decision;
  /** Whether the person changed the choice, so it can be undone. */
  choiceChanged: boolean;
  /** Changes the decision; null goes back to what the search answered. */
  onDecide: (change: Partial<Decision> | null) => void;
  onCopySku: (sku: string) => void;
  /** The person is near a match, so they may open its product: a chance to load it early. */
  onApproach: (productId: string) => void;
}

/**
 * One product the customer asked for, with up to three catalog products, best first.
 * The person can pick another one, change the quantity, or say we don't sell it.
 * When nothing relevant was found, the closest products are hidden until asked for.
 */
export function QuoteItem({
  item,
  decision,
  choiceChanged,
  onDecide,
  onCopySku,
  onApproach,
}: QuoteItemProps) {
  const { choice, quantity } = decision;
  const review = choice === null;
  const notSold = choice === "not_sold";
  const reason = review ? reviewReason(item) : null;
  const sizesMatch = allSizesMatch(item);
  const guesses = matchesAreGuesses(item);
  const [showGuesses, setShowGuesses] = useState(false);
  const listId = useId();
  const showMatches =
    item.matches.length > 0 && !notSold && (!guesses || showGuesses || choice !== null);
  const status = review
    ? "Needs review"
    : notSold
      ? "Not sold"
      : choiceChanged
        ? "Chosen"
        : "Matched";

  return (
    <article
      className={`${styles.item} ${review ? styles.review : ""} ${notSold ? styles.notSold : ""}`}
      aria-label={`${item.description}: ${status.toLowerCase()}`}
    >
      <div className={styles.head}>
        <label className={styles.qty}>
          <input
            inputMode="numeric"
            autoComplete="off"
            aria-label={`Quantity of ${item.description}`}
            placeholder="–"
            value={quantity ?? ""}
            onChange={(event) => onDecide({ quantity: parseQuantity(event.target.value) })}
          />
          <small aria-hidden="true">qty</small>
        </label>
        <div className={styles.title}>
          <div className={styles.request}>{item.description}</div>
          {quantity === null && <div className={styles.sub}>No quantity given</div>}
        </div>
        <Badge tone={review ? "review" : notSold ? "neutral" : "matched"}>{status}</Badge>
      </div>
      {reason && (
        <div className={styles.reviewMsg}>
          <strong>{reason.title}</strong> {reason.detail}
          {guesses && (
            <div className={styles.reveal}>
              <Button
                variant="ghost"
                size="sm"
                aria-expanded={showGuesses}
                aria-controls={listId}
                onClick={() => setShowGuesses((shown) => !shown)}
              >
                {showGuesses ? "Hide them" : "Show the closest anyway"}
              </Button>
              {showGuesses && <span>These are probably wrong.</span>}
            </div>
          )}
        </div>
      )}
      {showMatches && (
        <ol id={listId} className={styles.matches} aria-label="Closest products, best first">
          {item.matches.map((match, index) => (
            <MatchRow
              key={`${match.sku}-${index}`}
              match={match}
              rank={index + 1}
              chosen={choice === index}
              highlighted={choice === index || (review && index === 0)}
              onChoose={() => onDecide({ choice: index })}
              sizesMatch={index === 0 && sizesMatch}
              onCopySku={onCopySku}
              onApproach={onApproach}
            />
          ))}
        </ol>
      )}
      <div className={styles.foot}>
        {notSold && <span>The reply will say we don&apos;t sell this.</span>}
        {!notSold && (
          <Button
            variant="ghost"
            size="sm"
            aria-label={`We don't sell ${item.description}`}
            onClick={() => onDecide({ choice: "not_sold" })}
          >
            We don&apos;t sell this
          </Button>
        )}
        {choiceChanged && (
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Undo the choice for ${item.description}`}
            onClick={() => onDecide(null)}
          >
            Undo
          </Button>
        )}
      </div>
    </article>
  );
}

interface MatchRowProps {
  match: Match;
  rank: number;
  /** The product we will offer. Copying its SKU only makes sense then. */
  chosen: boolean;
  highlighted: boolean;
  sizesMatch: boolean;
  onChoose: () => void;
  onCopySku: (sku: string) => void;
  onApproach: (productId: string) => void;
}

function MatchRow({
  match,
  rank,
  chosen,
  highlighted,
  sizesMatch,
  onChoose,
  onCopySku,
  onApproach,
}: MatchRowProps) {
  const approach = () => match.product_id && onApproach(match.product_id);
  return (
    <li
      className={`${styles.match} ${highlighted ? styles.best : ""}`}
      aria-current={chosen || undefined}
      onPointerEnter={approach}
      onFocus={approach}
    >
      <div
        className={styles.rank}
        aria-label={`Rank ${rank}`}
        title={`Score ${match.score.toFixed(3)}`}
      >
        {rank}
      </div>
      <div>
        <HoverCard content={<MatchPeek match={match} />}>
          <div className={styles.name}>
            {match.product_id ? (
              <Link to={`/catalog/products/${match.product_id}`}>{match.name}</Link>
            ) : (
              match.name
            )}{" "}
            <span className={styles.sku}>{match.sku}</span>
          </div>
          <div className={styles.specs}>{match.source.excerpt}</div>
        </HoverCard>
        <div className={styles.meta}>
          {match.source.page === null ? (
            <span className={styles.app}>
              <Icon name="pencil" /> Added in the app, not in the catalog PDF
            </span>
          ) : (
            <PdfPageLink
              url={CATALOG_PDF_URL}
              name={match.source.document ?? "catalog.pdf"}
              page={match.source.page}
            />
          )}
          {sizesMatch && <Badge tone="matched">All sizes match</Badge>}
          {match.missing_specs.length > 0 && (
            <>
              <span className={styles.lacks}>Lacks</span>
              {match.missing_specs.map((spec) => (
                <span key={spec} className={styles.tag}>
                  {spec}
                </span>
              ))}
            </>
          )}
        </div>
      </div>
      <div className={styles.actions}>
        {chosen ? (
          <Button variant="ghost" size="sm" onClick={() => onCopySku(match.sku)}>
            Copy SKU
          </Button>
        ) : (
          <Button size="sm" aria-label={`Use ${match.name}`} onClick={onChoose}>
            Use this one
          </Button>
        )}
        {match.product_id && (
          <ButtonLink
            to={`/catalog/products/${match.product_id}`}
            variant="ghost"
            size="sm"
            aria-label={`View ${match.name}`}
          >
            View
          </ButtonLink>
        )}
      </div>
    </li>
  );
}
