import { Peek } from "@/components/ui/peek";
import type { Match } from "@/features/quotes/types";

/** A match at a glance, for a hover card: enough to decide on it without leaving the results. */
export function MatchPeek({ match }: { match: Match }) {
  const { page, excerpt } = match.source;
  return (
    <Peek
      title={match.name}
      label={match.category}
      facts={excerpt.split(", ")}
      text={match.description}
      footStart={page === null ? "Added in the app" : `Catalog page ${page}`}
      footEnd={match.missing_specs.length > 0 && `Lacks ${match.missing_specs.join(", ")}`}
    />
  );
}
