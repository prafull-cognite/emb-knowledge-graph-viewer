import type { OverviewDisplayState } from '@/lib/landing/overviewState';

export function OverviewStatus({
  state,
  failedModels,
}: {
  state: OverviewDisplayState;
  failedModels: string[];
}) {
  if (state === 'ready' || state === 'loading') {
    return null;
  }

  const message =
    state === 'empty'
      ? 'No instances found in this project yet.'
      : state === 'partial-failure'
        ? `Loaded with errors — ${failedModels.length} data model${failedModels.length === 1 ? '' : 's'} failed to load.`
        : "Couldn't load the project overview. Refresh to try again.";

  return (
    <div
      className="absolute right-4 top-4 z-20 max-w-sm rounded-md border bg-card-background px-3 py-2 text-xs text-foreground/80 shadow"
      data-testid="overview-status"
      data-state={state}
    >
      {message}
    </div>
  );
}
