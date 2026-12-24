import { Alert } from "@/components/ui/alert";
import { useHealth } from "@/features/health/api/get-health";

/**
 * Warns when the last catalog change is saved but not searchable yet (search_up_to_date is
 * false, for example while OpenAI is down). Shows nothing otherwise.
 */
export function SearchStatusAlert() {
  const { data } = useHealth();
  if (!data || data.search_up_to_date) return null;
  return (
    <Alert tone="review" title="Your change is saved, but quotes may not see it yet.">
      Search couldn't be updated; it will catch up after the next change or a restart.
    </Alert>
  );
}
