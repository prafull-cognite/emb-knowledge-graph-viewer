/**
 * PropertyPanel - slide-over right panel showing properties of the selected
 * node or edge. Floats over the graph canvas with glass-morphism.
 */

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable } from "./DataTable";
import { NodeExpansionControls } from "./NodeExpansionControls";
import type {
  GraphNode,
  GraphEdge,
  ViewDefinition,
  ViewReference,
} from "@/lib/graphTypes";
import { getViewColour } from "@/lib/graphTypes";
import type { ColourAssignment } from "@/lib/visual-encoding/colourAssignment";
import {
  getDirectRelationProperties,
  classifyViews,
  findNodeViews,
} from "@/hooks/useViewDefinitions";

interface PropertyPanelProps {
  isOpen: boolean;
  selectedNode: GraphNode | null;
  selectedEdge: GraphEdge | null;
  views: ViewDefinition[];
  colourAssignment?: ColourAssignment | null;
  onExpandNode: (nodeId: string, direction: "outwards" | "inwards") => void;
  onExpandNHop: (params: {
    nodeId: string;
    hops: number;
    direction: "outwards" | "inwards";
    edgeType?: { space: string; externalId: string };
  }) => void;
  onFollowDirectRelation: (
    nodeId: string,
    sourceView: ViewReference,
    propertyIdentifier: string,
    targetView?: ViewReference,
    displayName?: string,
    connectionType?: string,
    through?: { source: ViewReference; identifier: string },
  ) => void;
  isLoading: boolean;
}

export function PropertyPanel({
  isOpen,
  selectedNode,
  selectedEdge,
  views,
  onExpandNode,
  onExpandNHop,
  onFollowDirectRelation,
  isLoading,
  colourAssignment,
}: PropertyPanelProps) {
  const hasSelection = selectedNode || selectedEdge;
  const colourFor = (vt: string): string =>
    colourAssignment?.colorForViewType(vt) ?? getViewColour(vt);

  return (
    <div
      className={`absolute right-3 top-3 z-30 flex h-[calc(100%-1.5rem)] w-[360px] flex-col overflow-hidden rounded-xl border bg-card-background shadow-lg transition-all duration-300 ${
        isOpen
          ? "translate-x-0 opacity-100"
          : "translate-x-[calc(100%+1rem)] opacity-0"
      }`}
    >
      {/* Panel title */}
      <div className="flex items-center border-b px-3 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground/60">
          Properties
        </h2>
      </div>

      {!hasSelection ? (
        <div className="flex flex-1 items-center justify-center">
          <p className="text-xs text-foreground/60">
            Select a node or edge to view properties
          </p>
        </div>
      ) : (
        <Tabs defaultValue="table" className="flex flex-1 flex-col overflow-hidden">
          {/* Shared identity header — same across both tabs */}
          <div className="shrink-0 border-b px-3 py-2.5">
            {selectedNode && (
              <>
                <h3 className="text-sm font-semibold leading-tight">{selectedNode.label}</h3>
                <p className="mt-0.5 break-all text-[11px] text-foreground/60">
                  {selectedNode.space} / {selectedNode.externalId}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {selectedNode.viewTypes.map((vt) => (
                    <Badge
                      key={vt}
                      variant="secondary"
                      className="h-auto max-w-full px-1.5 py-0.5 text-[10px]"
                      style={{ borderLeft: `3px solid ${colourFor(vt)}` }}
                    >
                      {vt}
                    </Badge>
                  ))}
                </div>
              </>
            )}
            {selectedEdge && (
              <>
                <h3 className="text-sm font-semibold leading-tight">{selectedEdge.label}</h3>
                <p className="mt-0.5 break-all text-[11px] text-foreground/60">
                  {selectedEdge.space} / {selectedEdge.externalId}
                </p>
                {selectedEdge.edgeType && (
                  <Badge variant="outline" className="mt-1.5 h-auto px-1.5 py-0.5 text-[10px]">
                    {selectedEdge.edgeType.space}/{selectedEdge.edgeType.externalId}
                  </Badge>
                )}
              </>
            )}
          </div>

          <TabsList className="mx-3 mt-2 grid w-auto grid-cols-2 shrink-0">
            <TabsTrigger value="properties" className="text-xs">
              Properties
            </TabsTrigger>
            <TabsTrigger value="table" className="text-xs">
              Table
            </TabsTrigger>
          </TabsList>

          <TabsContent value="properties" className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              <div className="space-y-3 p-3">
                {selectedNode && (
                  <NodeProperties
                    node={selectedNode}
                    views={views}
                    onExpandNode={onExpandNode}
                    onExpandNHop={onExpandNHop}
                    onFollowDirectRelation={onFollowDirectRelation}
                    isLoading={isLoading}
                  />
                )}
                {selectedEdge && <EdgeProperties edge={selectedEdge} />}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="table" className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              <div className="p-3">
                {selectedNode && (
                  <DataTable
                    properties={selectedNode.properties}
                    label={selectedNode.label}
                    identity={{
                      name: selectedNode.label,
                      space: selectedNode.space,
                      externalId: selectedNode.externalId,
                      nodeTypes: selectedNode.viewTypes,
                    }}
                  />
                )}
                {selectedEdge && (
                  <DataTable
                    properties={selectedEdge.properties}
                    label={selectedEdge.label}
                  />
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Node Properties
// ---------------------------------------------------------------------------

function NodeProperties({
  node,
  views,
  onExpandNode,
  onExpandNHop,
  onFollowDirectRelation,
  isLoading,
}: {
  node: GraphNode;
  views: ViewDefinition[];
  onExpandNode: (nodeId: string, direction: "outwards" | "inwards") => void;
  onExpandNHop: (params: {
    nodeId: string;
    hops: number;
    direction: "outwards" | "inwards";
    edgeType?: { space: string; externalId: string };
  }) => void;
  onFollowDirectRelation: (
    nodeId: string,
    sourceView: ViewReference,
    propertyIdentifier: string,
    targetView?: ViewReference,
    displayName?: string,
    connectionType?: string,
    through?: { source: ViewReference; identifier: string },
  ) => void;
  isLoading: boolean;
}) {
  const directRelations = useMemo(() => {
    const result: Array<{
      viewDef: ViewDefinition;
      propertyName: string;
      displayName?: string;
      targetView?: ViewReference;
      connectionType?: string;
      through?: { source: ViewReference; identifier: string };
    }> = [];

    // Only show direct relations from views that this node actually belongs to.
    // Use findNodeViews to get the most specific (leaf) views for this node.
    const nodeViews = findNodeViews(node.viewTypes, views);

    // Deduplicate by propertyName to avoid showing inherited properties multiple times.
    const seen = new Set<string>();

    for (const view of nodeViews) {
      const rels = getDirectRelationProperties(view);
      for (const rel of rels) {
        const key = `${rel.propertyName}:${rel.connectionType ?? ""}`;
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({
          viewDef: view,
          ...rel,
        });
      }
    }

    return result;
  }, [node.viewTypes, views]);

  return (
    <div className="space-y-3">
      {/* Quick expand controls */}
      <div className="flex gap-1.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onExpandNode(node.id, "outwards")}
          disabled={isLoading}
          className="flex-1 text-xs"
        >
          Expand Out
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onExpandNode(node.id, "inwards")}
          disabled={isLoading}
          className="flex-1 text-xs"
        >
          Expand In
        </Button>
      </div>

      {/* N-hop expansion */}
      <NodeExpansionControls
        nodeId={node.id}
        edgeViews={classifyViews(views).edgeViews}
        onExpand={onExpandNHop}
        isLoading={isLoading}
      />

      <Separator />

      {/* Properties by view */}
      {Object.entries(node.properties).map(([viewKey, props]) => (
        <PropertyGroup key={viewKey} viewKey={viewKey} properties={props} />
      ))}

      {/* Direct Relations */}
      {directRelations.length > 0 && (
        <>
          <Separator />
          <div>
            <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
              Direct Relations
            </h4>
            <div className="space-y-0.5">
              {directRelations.map((rel) => (
                <Button
                  key={`${rel.viewDef.externalId}/${rel.propertyName}`}
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    onFollowDirectRelation(
                      node.id,
                      {
                        space: rel.viewDef.space,
                        externalId: rel.viewDef.externalId,
                        version: rel.viewDef.version,
                      },
                      rel.propertyName,
                      rel.targetView,
                      rel.displayName,
                      rel.connectionType,
                      rel.through,
                    )
                  }
                  disabled={isLoading}
                  className="h-auto w-full justify-start px-2 py-1.5 text-left text-xs"
                >
                  <span className="truncate">
                    {rel.displayName ?? rel.propertyName}
                    {rel.displayName && rel.displayName !== rel.propertyName && (
                      <span className="ml-1 text-foreground/60">
                        ({rel.propertyName})
                      </span>
                    )}
                    {rel.connectionType === "multi_reverse_direct_relation" && (
                      <span className="ml-1 text-foreground/60">
                        (reverse)
                      </span>
                    )}
                  </span>
                </Button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Edge Properties
// ---------------------------------------------------------------------------

function EdgeProperties({ edge }: { edge: GraphEdge }) {
  return (
    <div className="space-y-3">
      <div className="break-all text-xs text-foreground/60">
        <p>
          <span className="font-medium">Source:</span> {edge.source}
        </p>
        <p>
          <span className="font-medium">Target:</span> {edge.target}
        </p>
      </div>

      <Separator />

      {Object.entries(edge.properties).map(([viewKey, props]) => (
        <PropertyGroup key={viewKey} viewKey={viewKey} properties={props} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Property Group
// ---------------------------------------------------------------------------

function PropertyGroup({
  viewKey,
  properties,
}: {
  viewKey: string;
  properties: Record<string, unknown>;
}) {
  const entries = Object.entries(properties).filter(
    ([, value]) => value !== null && value !== undefined,
  );

  if (entries.length === 0) return null;

  return (
    <div>
      <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
        {viewKey}
      </h4>
      <div className="space-y-0.5">
        {entries.map(([key, value]) => (
          <div
            key={key}
            className="flex items-start gap-2 rounded px-2 py-1 text-xs hover:bg-muted-background/50"
          >
            <span className="shrink-0 font-medium text-foreground/60">
              {key}
            </span>
            <span className="break-all text-foreground">
              {formatValue(value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") {
    if (
      "space" in (value as Record<string, unknown>) &&
      "externalId" in (value as Record<string, unknown>)
    ) {
      const ref = value as { space: string; externalId: string };
      return `${ref.space}:${ref.externalId}`;
    }
    return JSON.stringify(value, null, 1);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}
