/**
 * What the salesperson decided about each item, on top of what the search answered, and the
 * SKU list and customer reply written from it. No React here.
 */
import type { ItemResult, Match, QuoteResponse } from "@/features/quotes/types";

/** The position in `matches` of the product to offer, "not_sold", or null while undecided. */
export type Choice = number | "not_sold" | null;

export interface Decision {
  choice: Choice;
  quantity: number | null;
}

/** Only what was changed, by the item's position in the response. */
export type DecisionChanges = Record<number, Partial<Decision>>;

/** A matched item starts with its best product chosen; one that needs review starts undecided. */
export function decisionFor(item: ItemResult, change?: Partial<Decision>): Decision {
  const start: Decision = {
    choice: item.status === "matched" && item.matches.length > 0 ? 0 : null,
    quantity: item.quantity,
  };
  return { ...start, ...change };
}

export function chosenMatch(item: ItemResult, { choice }: Decision): Match | null {
  return typeof choice === "number" ? (item.matches[choice] ?? null) : null;
}

/** How many items have a product, are not sold, or still wait for a decision. */
export function countDecisions(response: QuoteResponse, changes: DecisionChanges) {
  const counts = { chosen: 0, notSold: 0, undecided: 0 };
  response.items.forEach((item, i) => {
    const { choice } = decisionFor(item, changes[i]);
    if (choice === null) counts.undecided++;
    else if (choice === "not_sold") counts.notSold++;
    else counts.chosen++;
  });
  return counts;
}

/** What was typed as a quantity: whole numbers from 1, or null when empty. */
export function parseQuantity(typed: string): number | null {
  return Number(typed.replace(/\D/g, "").slice(0, 6)) || null;
}

/** The chosen SKU of each item with its quantity, one per line, ready to paste. */
export function skuLines(response: QuoteResponse, changes: DecisionChanges = {}): string {
  return response.items
    .flatMap((item, i) => {
      const decision = decisionFor(item, changes[i]);
      const match = chosenMatch(item, decision);
      return match ? [`${decision.quantity ?? 1} x ${match.sku}`] : [];
    })
    .join("\n");
}

/**
 * A reply to the customer, as plain text to paste into an email. It says when a product lacks
 * a size that was asked for, and never promises a price, stock or a delivery date.
 */
export function replyText(response: QuoteResponse, changes: DecisionChanges = {}): string {
  const offered: string[] = [];
  const notSold: string[] = [];
  response.items.forEach((item, i) => {
    const decision = decisionFor(item, changes[i]);
    const match = chosenMatch(item, decision);
    if (match) {
      const product = `${match.name} (${match.sku})`;
      const line =
        decision.quantity === null
          ? `- ${product}. Please tell us how many you need.`
          : `- ${decision.quantity} x ${product}`;
      const missing = match.missing_specs.join(", ");
      offered.push(
        missing ? `${line}\n  Please note: this differs from the ${missing} you asked for.` : line,
      );
    } else if (decision.choice === "not_sold") {
      notSold.push(`- ${item.description}`);
    }
  });

  const parts = ["Hello,", "Thank you for your request."];
  if (offered.length > 0) parts.push(`We can offer:\n${offered.join("\n")}`);
  if (notSold.length > 0) parts.push(`Sorry, we don't sell:\n${notSold.join("\n")}`);
  if (offered.length > 0 && response.needed_by)
    parts.push(`We have noted that you need this by ${response.needed_by}.`);
  parts.push("Kind regards");
  return parts.join("\n\n");
}
