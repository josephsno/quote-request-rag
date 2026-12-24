import { Link } from "react-router";

import { EmptyState } from "@/components/ui/empty-state";

/** Any URL the router doesn't know. */
export function NotFound() {
  return (
    <EmptyState
      title="This page doesn't exist"
      icon="question"
      action={<Link to="/quotes/new">Start a new quote</Link>}
    >
      The link may be old, or mistyped.
    </EmptyState>
  );
}
