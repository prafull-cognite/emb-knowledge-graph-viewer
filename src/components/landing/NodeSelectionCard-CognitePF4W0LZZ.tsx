import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { getViewColour } from '@/lib/graphTypes';
import type { ColourAssignment } from '@/lib/visual-encoding/colourAssignment';

export function NodeSelectionCard({
  label,
  description,
  viewType,
  onOpenInExplorer,
  onDismiss,
  colourAssignment,
}: {
  label: string;
  description?: string;
  viewType: string;
  onOpenInExplorer: () => void;
  onDismiss: () => void;
  colourAssignment?: ColourAssignment | null;
}) {
  const accent = colourAssignment?.colorForViewType(viewType) ?? getViewColour(viewType);

  return (
    <div
      role="region"
      aria-label={`Selected node: ${label}`}
      className="pointer-events-auto absolute bottom-6 left-1/2 z-20 w-full max-w-xl -translate-x-1/2 rounded-lg border border-border bg-card-background p-4 shadow-xl"
      style={{ borderLeftWidth: 3, borderLeftColor: accent }}
      data-testid="node-selection-card"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className="line-clamp-2 text-base font-semibold leading-snug text-foreground"
            title={label}
          >
            {label}
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            <span className="truncate text-xs text-foreground/70">{viewType}</span>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={onDismiss}
          aria-label="Clear selection"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {description ? (
        <p
          className="mt-2 line-clamp-2 text-sm leading-snug text-foreground/80"
          data-testid="node-selection-description"
        >
          {description}
        </p>
      ) : null}

      <Button className="mt-3 w-full" size="sm" onClick={onOpenInExplorer}>
        Open in graph explorer
      </Button>
    </div>
  );
}
