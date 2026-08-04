import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  LANDING_LAYOUT_PRESETS,
  LANDING_LAYOUT_SPACING_MAX,
  LANDING_LAYOUT_SPACING_MIN,
} from '@/lib/force-graph-3d/layoutSettings';

export function LandingSpacingControls({
  spacing,
  onSpacingChange,
}: {
  spacing: number;
  onSpacingChange: (spacing: number) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div
      className="pointer-events-auto absolute bottom-4 right-4 z-30 rounded-lg border border-border/60 bg-card-background/90 shadow-md backdrop-blur-sm"
      data-testid="landing-spacing-controls"
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-foreground/70 hover:text-foreground"
        aria-expanded={!collapsed}
        aria-label="Toggle spacing controls"
      >
        Spacing
        {collapsed ? (
          <ChevronUp className="h-3 w-3" />
        ) : (
          <ChevronDown className="h-3 w-3" />
        )}
      </button>

      {!collapsed ? (
        <div className="border-t border-border/40 px-3 pb-3 pt-2">
          <div className="flex gap-1">
            {(
              [
                { label: 'Loose', value: LANDING_LAYOUT_PRESETS.loose },
                { label: 'Normal', value: LANDING_LAYOUT_PRESETS.normal },
                { label: 'Tight', value: LANDING_LAYOUT_PRESETS.tight },
              ] as const
            ).map((preset) => (
              <Button
                key={preset.label}
                type="button"
                variant={spacing === preset.value ? 'default' : 'outline'}
                size="sm"
                className="h-6 flex-1 px-2 text-[10px]"
                onClick={() => onSpacingChange(preset.value)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <input
            type="range"
            min={LANDING_LAYOUT_SPACING_MIN}
            max={LANDING_LAYOUT_SPACING_MAX}
            step={5}
            value={spacing}
            onChange={(event) => onSpacingChange(Number(event.target.value))}
            className="mt-2 w-full accent-primary"
            aria-label="Graph spacing"
          />
        </div>
      ) : null}
    </div>
  );
}
