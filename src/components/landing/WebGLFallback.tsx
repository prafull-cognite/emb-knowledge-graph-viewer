import { Button } from '@/components/ui/button';

export function WebGLFallback({ onOpenExplorer }: { onOpenExplorer: () => void }) {
  return (
    <div
      className="flex h-full min-h-[50vh] flex-col items-center justify-center gap-4 bg-background px-6 text-center"
      data-testid="webgl-fallback"
    >
      <h2 className="text-lg font-semibold">3D overview unavailable</h2>
      <p className="max-w-md text-sm text-foreground/60">
        Your browser can't render the 3D view. Your data is unaffected — open the graph
        explorer to continue.
      </p>
      <Button onClick={onOpenExplorer}>Open in graph explorer</Button>
    </div>
  );
}
