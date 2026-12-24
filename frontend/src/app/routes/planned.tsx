import { EmptyState } from "@/components/ui/empty-state";

interface PlannedProps {
  title: string;
}

/** Holds the place of a screen that isn't built yet. Each feature's PR replaces its uses. */
export function Planned({ title }: PlannedProps) {
  return (
    <>
      <h1 style={{ marginBottom: "var(--s6)" }}>{title}</h1>
      <EmptyState title="Not built yet" icon="…">
        This screen is designed in <code>frontend/designs/</code> and comes in its own pull request.
      </EmptyState>
    </>
  );
}
