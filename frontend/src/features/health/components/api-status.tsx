import { Badge } from "@/components/ui/badge";
import { useHealth } from "@/features/health/api/get-health";

/** A small badge in the header: whether the API is reachable, and how it matches. */
export function ApiStatus() {
  const { data, isPending, isError } = useHealth();

  let badge;
  if (isPending) badge = <Badge>Checking the API…</Badge>;
  else if (isError) badge = <Badge tone="danger">API unreachable</Badge>;
  else if (!data.search_up_to_date) badge = <Badge tone="review">Search out of date</Badge>;
  else
    badge = (
      <Badge tone="info">{data.mode === "openai" ? "OpenAI matching" : "Offline matching"}</Badge>
    );

  return <div role="status">{badge}</div>;
}
