import { Button } from '@/components/ui/button';

export function LoadProgress({
  nodeCount,
  isLoading,
  onCancel,
}: {
  nodeCount: number;
  isLoading: boolean;
  onCancel: () => void;
}) {
  if (!isLoading) {
    return null;
  }

  return (
    <div className="absolute bottom-4 left-4 z-20 flex items-center gap-3 rounded-md border bg-background/90 px-3 py-2 text-sm shadow">
      <span data-testid="load-progress-count">{nodeCount} nodes loaded…</span>
      <Button variant="outline" size="sm" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}
