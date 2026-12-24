import { useId, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import type { ItemResult, Match } from "@/features/quotes/types";
import {
  allSizesMatch,
  matchesAreGuesses,
  reviewReason,
} from "@/features/quotes/utils/quote-rules";

import styles from "./quote-item.module.css";

interface QuoteItemProps {
  item: ItemResult;
  onCopySku: (sku: string) => void;
}

/**
 * One product the customer asked for, with up to three catalog products, best first.
 * When nothing relevant was found, the closest products are hidden until asked for.
 */
export function QuoteItem({ item, onCopySku }: QuoteItemProps) {
  const review = item.status === "needs_review";
  const reason = review ? reviewReason(item) : null;
  const sizesMatch = allSizesMatch(item);
  const guesses = matchesAreGuesses(item);
  const [showGuesses, setShowGuesses] = useState(false);
  const listId = useId();
  const showMatches = item.matches.length > 0 && (!guesses || showGuesses);

  return (
    <article
      className={`${styles.item} ${review ? styles.review : ""}`}
      aria-label={`${item.description}: ${review ? "needs review" : "matched"}`}
    >
      <div className={styles.head}>
        <div className={`${styles.qty} ${item.quantity === null ? styles.noQty : ""}`}>
          {item.quantity ?? "–"}
          <small>qty</small>
        </div>
        <div className={styles.title}>
          <div className={styles.request}>{item.description}</div>
          {item.quantity === null && <div className={styles.sub}>No quantity given</div>}
        </div>
        <Badge tone={review ? "review" : "matched"}>{review ? "Needs review" : "Matched"}</Badge>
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
              // Copying only makes sense for a product we'd actually offer.
              canCopy={index === 0 && !review}
              sizesMatch={index === 0 && sizesMatch}
              onCopySku={onCopySku}
            />
          ))}
        </ol>
      )}
    </article>
  );
}

interface MatchRowProps {
  match: Match;
  rank: number;
  canCopy: boolean;
  sizesMatch: boolean;
  onCopySku: (sku: string) => void;
}

function MatchRow({ match, rank, canCopy, sizesMatch, onCopySku }: MatchRowProps) {
  return (
    <li className={`${styles.match} ${rank === 1 ? styles.best : ""}`}>
      <div className={styles.rank} aria-label={`Rank ${rank}`}>
        {rank}
      </div>
      <div>
        <div className={styles.name}>
          {match.name} <span className={styles.sku}>{match.sku}</span>
        </div>
        <div className={styles.specs} title={`Score ${match.score.toFixed(3)}`}>
          {match.source.excerpt}
        </div>
        <div className={styles.meta}>
          {match.source.page === null ? (
            <span className={`${styles.source} ${styles.app}`}>
              ✎ Added in the app, not in the catalog PDF
            </span>
          ) : (
            <span className={styles.source}>
              <span aria-hidden="true">📄</span>
              <span className={styles.doc}>{match.source.document}</span> · page {match.source.page}
            </span>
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
        {canCopy && (
          <Button variant="ghost" size="sm" onClick={() => onCopySku(match.sku)}>
            Copy SKU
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
