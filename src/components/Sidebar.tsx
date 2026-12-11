/**
 * Sidebar - floating legend panel showing all node view colours and
 * all relation types with per-type colour coding and visibility checkboxes.
 */

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import type { GraphNode, GraphEdge } from "@/lib/graphTypes";
import {
  getViewColour,
  getRelationStyle,
  type RelationStyle,
} from "@/lib/graphTypes";

export interface LegendRelationType {
  /** Unique key: e.g. "space/externalId" for edges, "dr:propertyName" for direct relations */
  key: string;
  /** Display label */
  label: string;
  /** Colour for this relation type */
  colour: string;
  /** Whether this is a direct relation (dashed) or edge (solid) */
  isDirect: boolean;
  /** Deterministic visual style for this relation type. */
  style: RelationStyle;
  /** Count of edges of this type */
  count: number;
}

interface SidebarProps {
  isOpen: boolean;
  nodes: GraphNode[];
  edges: GraphEdge[];
  hiddenNodeTypes: Set<string>;
  hiddenRelationTypes: Set<string>;
  onToggleNodeType: (viewType: string) => void;
  onToggleRelationType: (relationKey: string) => void;
}

export function Sidebar({
  isOpen,
  nodes,
  edges,
  hiddenNodeTypes,
  hiddenRelationTypes,
  onToggleNodeType,
  onToggleRelationType,
}: SidebarProps) {
  // Collect unique view types present in the current graph
  const viewLegend = useMemo(() => {
    const map = new Map<string, { colour: string; count: number }>();
    for (const node of nodes) {
      for (const vt of node.viewTypes) {
        const existing = map.get(vt);
        if (existing) {
          existing.count += 1;
        } else {
          map.set(vt, { colour: getViewColour(vt), count: 1 });
        }
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1].count - a[1].count);
  }, [nodes]);

  // Collect all unique relation types
  const relationLegend: LegendRelationType[] = useMemo(() => {
    const map = new Map<string, LegendRelationType>();
    for (const edge of edges) {
      const isDirect = edge.relationType === "directRelation";
      const key = isDirect
        ? `dr:${edge.label}`
        : edge.edgeType
          ? `${edge.edgeType.space}/${edge.edgeType.externalId}`
          : edge.label;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        const style = getRelationStyle(key, isDirect);
        // Use the resolved label (which may already be human-readable name)
        const label = edge.label;
        map.set(key, {
          key,
          label,
          colour: style.colour,
          isDirect,
          style,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [edges]);

  const hasContent = viewLegend.length > 0 || relationLegend.length > 0;

  return (
    <div
      className={`absolute left-3 top-3 z-30 flex h-auto max-h-[calc(100%-1.5rem)] min-h-0 w-[280px] max-w-[min(320px,calc(100%-1.5rem))] resize-x flex-col overflow-hidden rounded-xl border bg-card-background shadow-lg transition-all duration-300 ${
        isOpen && hasContent
          ? "translate-x-0 opacity-100"
          : "-translate-x-[calc(100%+1rem)] opacity-0 pointer-events-none"
      }`}
    >
      {/* Header */}
      <div className="flex items-center border-b px-3 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground/60">
          Legend
        </h2>
      </div>

      <div className="relative min-h-0 flex-1">
        <ScrollArea className="max-h-[calc(100vh-5.5rem)]">
          <div className="space-y-3 p-3">
          {/* Node View colours */}
          {viewLegend.length > 0 && (
            <div>
              <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
                Node Types
              </h4>
              <div className="space-y-0.5">
                {viewLegend.map(([viewType, { colour, count }]) => {
                  const isHidden = hiddenNodeTypes.has(viewType);
                  return (
                    <button
                      key={viewType}
                      type="button"
                      onClick={() => onToggleNodeType(viewType)}
                      className={`flex w-full items-start gap-2 rounded px-2 py-1.5 text-xs transition-colors hover:bg-muted-background/50 ${
                        isHidden ? "opacity-40" : ""
                      }`}
                    >
                      <span
                        className={`h-3.5 w-3.5 shrink-0 rounded-sm border ${
                          isHidden
                            ? "border-foreground/40 bg-transparent"
                            : "border-transparent"
                        }`}
                        style={isHidden ? undefined : { backgroundColor: colour }}
                      />
                      <span className="min-w-0 flex-1 break-words text-left leading-snug">
                        {viewType}
                      </span>
                      <Badge
                        variant="secondary"
                        className="h-4 px-1.5 text-[10px]"
                      >
                        {count}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Relation types - per edge type */}
          {relationLegend.length > 0 && (
            <>
              <Separator />
              <div>
                <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
                  Relation Types
                </h4>
                <div className="space-y-0.5">
                  {relationLegend.map((rel) => {
                    const isHidden = hiddenRelationTypes.has(rel.key);
                    return (
                      <button
                        key={rel.key}
                        type="button"
                        onClick={() => onToggleRelationType(rel.key)}
                        className={`flex w-full items-start gap-2 rounded px-2 py-1.5 text-xs transition-colors hover:bg-muted-background/50 ${
                          isHidden ? "opacity-40" : ""
                        }`}
                      >
                        <svg width="32" height="10" className="mt-1 shrink-0">
                          <line
                            x1="0"
                            y1="5"
                            x2="32"
                            y2="5"
                            stroke={isHidden ? "currentColor" : rel.colour}
                            strokeWidth={rel.style.width}
                            strokeDasharray={rel.isDirect ? rel.style.dashPattern?.join(" ") : undefined}
                            strokeLinecap="round"
                            className={isHidden ? "text-foreground/60" : ""}
                          />
                        </svg>
                        <span className="min-w-0 flex-1 break-words text-left leading-snug">
                          <span>{rel.label}</span>
                          {rel.isDirect && (
                            <span className="ml-1 text-[10px] text-foreground/60">
                              (direct)
                            </span>
                          )}
                        </span>
                        <Badge
                          variant="secondary"
                          className="h-4 px-1.5 text-[10px]"
                        >
                          {rel.count}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          </div>
        </ScrollArea>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-card-background to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-card-background to-transparent" />
      </div>
    </div>
  );
}
