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
import { useGraphSettingsContext } from "@/contexts/GraphSettingsContext";
import type { ColourAssignment } from "@/lib/visual-encoding/colourAssignment";
import type { EdgeAssignment } from "@/lib/visual-encoding/edgeAssignment";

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
  /** Edge-assignment key (`space/externalId`) for assigned edge types. */
  assignmentKey?: string;
}

interface SidebarProps {
  isOpen: boolean;
  nodes: GraphNode[];
  edges: GraphEdge[];
  hiddenNodeTypes: Set<string>;
  hiddenRelationTypes: Set<string>;
  onToggleNodeType: (viewType: string) => void;
  onToggleRelationType: (relationKey: string) => void;
  colourAssignment?: ColourAssignment | null;
  edgeAssignment?: EdgeAssignment | null;
  /** Legend-hover isolation (FR-020); transient hover, not host-synced. */
  onHoverRelationType?: (assignmentKey: string | null) => void;
}

export function Sidebar({
  isOpen,
  nodes,
  edges,
  hiddenNodeTypes,
  hiddenRelationTypes,
  onToggleNodeType,
  onToggleRelationType,
  colourAssignment,
  edgeAssignment,
  onHoverRelationType,
}: SidebarProps) {
  const { settings } = useGraphSettingsContext();

  // Primary type per node (spec 003 FR-011): counts sum to the node count.
  // Additional leaf-view memberships are counted separately (FR-009).
  const { viewLegend, secondaryLegend } = useMemo(() => {
    const primary = new Map<
      string,
      { colour: string; count: number; label: string; familyKey: string; familyLabel: string }
    >();
    const secondary = new Map<string, number>();
    for (const node of nodes) {
      const [primaryType, ...rest] = node.viewTypes;
      if (primaryType) {
        const entry = colourAssignment?.entryForViewType(primaryType);
        const existing = primary.get(primaryType);
        if (existing) {
          existing.count += 1;
        } else {
          primary.set(primaryType, {
            colour: entry?.color ?? getViewColour(primaryType),
            count: 1,
            label: entry
              ? `${entry.displayName} /${entry.version}`
              : primaryType,
            familyKey: entry?.familyKey ?? primaryType,
            familyLabel: entry?.familyLabel ?? primaryType,
          });
        }
      }
      for (const vt of rest) {
        secondary.set(vt, (secondary.get(vt) ?? 0) + 1);
      }
    }
    return {
      viewLegend: Array.from(primary.entries()).sort((a, b) => b[1].count - a[1].count),
      secondaryLegend: Array.from(secondary.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [nodes, colourAssignment]);

  // Node types grouped by domain family (family header only when >1 member).
  const viewGroups = useMemo(() => {
    const groups = new Map<
      string,
      { familyLabel: string; items: typeof viewLegend }
    >();
    for (const item of viewLegend) {
      const key = item[1].familyKey;
      const group = groups.get(key) ?? { familyLabel: item[1].familyLabel, items: [] };
      group.items.push(item);
      groups.set(key, group);
    }
    return Array.from(groups.values());
  }, [viewLegend]);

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
        const fallback = getRelationStyle(key, isDirect);
        const entry = isDirect ? undefined : edgeAssignment?.entryForKey(key);
        const style: RelationStyle = entry
          ? { colour: entry.color, lineStyle: "solid", width: entry.width }
          : fallback;
        // Prefer the edge view's display name; fall back to the resolved label
        const label = entry?.displayName ?? edge.label;
        map.set(key, {
          key,
          label,
          colour: style.colour,
          isDirect,
          style,
          count: 1,
          assignmentKey: entry?.key,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [edges, edgeAssignment]);

  const hasContent = viewLegend.length > 0 || relationLegend.length > 0;

  const renderRelationRow = (rel: LegendRelationType) => {
    const isHidden = hiddenRelationTypes.has(rel.key);
    return (
      <button
        key={rel.key}
        type="button"
        onClick={() => onToggleRelationType(rel.key)}
        onMouseEnter={() =>
          rel.assignmentKey && onHoverRelationType?.(rel.assignmentKey)
        }
        onMouseLeave={() => onHoverRelationType?.(null)}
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
            <span className="ml-1 text-[10px] text-foreground/60">(direct)</span>
          )}
        </span>
        <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
          {rel.count}
        </Badge>
      </button>
    );
  };

  return (
    <div
      className={`absolute left-3 top-3 z-30 flex h-[calc(100%-1.5rem)] min-h-0 w-[280px] max-w-[min(320px,calc(100%-1.5rem))] resize-x flex-col overflow-hidden rounded-xl border bg-card-background shadow-lg transition-all duration-300 ${
        isOpen && hasContent
          ? "translate-x-0 opacity-100"
          : "-translate-x-[calc(100%+1rem)] opacity-0 pointer-events-none"
      }`}
    >
      {/* Header */}
      <div className="flex shrink-0 items-center border-b px-3 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground/60">
          Legend
        </h2>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <ScrollArea className="h-full">
          <div className="space-y-3 p-3 pr-2">
          {/* Node View colours */}
          {viewLegend.length > 0 && (
            <div>
              <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
                Node Types
              </h4>
              <div className="space-y-0.5">
                {viewGroups.map((group) => (
                  <div key={group.familyLabel}>
                    {group.items.length > 1 && (
                      <p className="px-2 pb-0.5 pt-1 text-[10px] font-medium text-foreground/50">
                        {group.familyLabel}
                      </p>
                    )}
                    {group.items.map(([viewType, { colour, count, label }]) => {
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
                            className={`h-3.5 w-3.5 shrink-0 rounded-full border ${
                              isHidden
                                ? "border-foreground/40 bg-transparent"
                                : "border-transparent"
                            }`}
                            style={isHidden ? undefined : { backgroundColor: colour }}
                          />
                          <span className="min-w-0 flex-1 break-words text-left leading-snug">
                            {label}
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
                ))}
              </div>
              {secondaryLegend.length > 0 && (
                <p className="px-2 pt-1.5 text-[10px] leading-snug text-foreground/50">
                  Also typed as:{' '}
                  {secondaryLegend
                    .map(([vt, count]) => `${vt} (${count})`)
                    .join(', ')}
                </p>
              )}
              {settings.colorGroups.length > 0 && (
                <p className="px-2 pt-1.5 text-[10px] leading-snug text-foreground/50">
                  Highlight groups active ({settings.colorGroups.length}) — group
                  colours override type colours on canvas; type colours above
                  remain the reference.
                </p>
              )}
            </div>
          )}

          {/* Relation types — edge instances and direct relations separately (FR-012) */}
          {relationLegend.length > 0 && (
            <>
              <Separator />
              {[
                {
                  title: 'Edge Types (instances)',
                  items: relationLegend.filter((r) => !r.isDirect),
                },
                {
                  title: 'Direct Relations (properties)',
                  items: relationLegend.filter((r) => r.isDirect),
                },
              ]
                .filter((section) => section.items.length > 0)
                .map((section) => (
              <div key={section.title}>
                <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
                  {section.title}
                </h4>
                <div className="space-y-0.5">
                  {section.items.map((rel) => renderRelationRow(rel))}
                </div>
              </div>
                ))}
            </>
          )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
