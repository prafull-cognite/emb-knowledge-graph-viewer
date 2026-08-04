/**
 * FilterPanel – allows filtering the graph by edge types.
 *
 * Shows checkboxes for each edge type present in the graph,
 * and allows toggling their visibility.
 */

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import type { GraphEdge } from "@/lib/graphTypes";

interface FilterPanelProps {
  edges: GraphEdge[];
  hiddenEdgeTypes: Set<string>;
  onToggleEdgeType: (edgeType: string) => void;
  onShowAll: () => void;
  onHideAll: () => void;
}

export function FilterPanel({
  edges,
  hiddenEdgeTypes,
  onToggleEdgeType,
  onShowAll,
  onHideAll,
}: FilterPanelProps) {
  // Collect unique edge types
  const edgeTypes = useMemo(() => {
    const types = new Map<string, number>();
    for (const edge of edges) {
      const type = edge.edgeType
        ? `${edge.edgeType.space}/${edge.edgeType.externalId}`
        : edge.label;
      types.set(type, (types.get(type) ?? 0) + 1);
    }
    return Array.from(types.entries()).sort((a, b) => b[1] - a[1]);
  }, [edges]);

  if (edgeTypes.length === 0) {
    return null;
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
          Edge Types
        </Label>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={onShowAll}
            className="text-[9px] text-link-foreground hover:underline"
          >
            All
          </button>
          <span className="text-[9px] text-foreground/60">/</span>
          <button
            type="button"
            onClick={onHideAll}
            className="text-[9px] text-link-foreground hover:underline"
          >
            None
          </button>
        </div>
      </div>
      <div className="space-y-0.5">
        {edgeTypes.map(([type, count]) => {
          const isHidden = hiddenEdgeTypes.has(type);
          return (
            <button
              key={type}
              type="button"
              onClick={() => onToggleEdgeType(type)}
              className={`flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-[10px] transition-colors hover:bg-muted-background/50 ${
                isHidden ? "opacity-40" : ""
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-sm border ${
                  isHidden
                    ? "border-foreground/40 bg-transparent"
                    : "border-primary-background bg-primary-background"
                }`}
              />
              <span className="flex-1 truncate">{type}</span>
              <Badge variant="secondary" className="h-3.5 px-1 text-[9px]">
                {count}
              </Badge>
            </button>
          );
        })}
      </div>
    </div>
  );
}
