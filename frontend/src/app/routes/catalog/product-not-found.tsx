import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

/** For not_found (deleted, or a bad link) and a malformed id in the URL. */
export function ProductNotFound() {
  return (
    <Card>
      <EmptyState
        icon="missing"
        title="This product isn't in the catalog"
        action={<ButtonLink to="/catalog">Back to the catalog</ButtonLink>}
      >
        It may have been deleted, or the link may be wrong.
      </EmptyState>
    </Card>
  );
}
