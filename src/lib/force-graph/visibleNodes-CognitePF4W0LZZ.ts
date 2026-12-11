import type { GraphEdge, GraphNode } from '@/lib/graphTypes';

import { buildAdjacencyMap, nodesWithinHops } from './adjacency';

export interface VisibleNodeFilterSettings {
  search: string;
  showOrphans: boolean;
  localDepth: number | null;
}

/**
 * Compute which node ids should be drawn on the canvas after graph settings filters.
 *
 * Uses `connectivityEdges` (full store edges) for orphan/depth detection so legend
 * relation-type hiding does not blank the canvas when "hide orphans" is enabled.
 */
export function computeVisibleNodeIds(
  nodes: GraphNode[],
  connectivityEdges: GraphEdge[],
  settings: VisibleNodeFilterSettings,
  originNodeId: string | null | undefined,
): Set<string> {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  let ids = new Set(nodes.map((n) => n.id));

  const search = settings.search.trim();
  if (search) {
    const q = search.toLowerCase();
    ids = new Set(
      [...ids].filter((id) => {
        const node = nodeMap.get(id);
        if (!node) return false;
        return (
          node.label.toLowerCase().includes(q) ||
          node.viewTypes.some((vt) => vt.toLowerCase().includes(q))
        );
      }),
    );
  }

  const adjacency = buildAdjacencyMap(connectivityEdges);

  if (settings.localDepth !== null && originNodeId) {
    const within = nodesWithinHops(originNodeId, settings.localDepth, adjacency);
    ids = new Set([...ids].filter((id) => within.has(id)));
  }

  if (!settings.showOrphans) {
    const visibleIds = ids;
    const hasRelevantConnectivity = connectivityEdges.some(
      (edge) => visibleIds.has(edge.source) || visibleIds.has(edge.target),
    );

    if (hasRelevantConnectivity) {
      const connected = new Set<string>();
      for (const edge of connectivityEdges) {
        if (visibleIds.has(edge.source) && visibleIds.has(edge.target)) {
          connected.add(edge.source);
          connected.add(edge.target);
        }
      }
      if (originNodeId && visibleIds.has(originNodeId)) {
        connected.add(originNodeId);
      }
      ids = new Set([...ids].filter((id) => connected.has(id)));
    }
  }

  return ids;
}

/** Count nodes that would actually be drawn after settings + legend filters. */
export function countDrawableNodes(
  nodes: GraphNode[],
  connectivityEdges: GraphEdge[],
  settings: VisibleNodeFilterSettings,
  originNodeId: string | null | undefined,
  hiddenNodeTypes: Set<string>,
): number {
  const visible = computeVisibleNodeIds(
    nodes,
    connectivityEdges,
    settings,
    originNodeId,
  );
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  let count = 0;
  for (const id of visible) {
    const node = nodeById.get(id);
    if (!node) continue;
    if (filterNodesByLegendVisibility([node], hiddenNodeTypes).length > 0) {
      count += 1;
    } else if (originNodeId && id === originNodeId) {
      count += 1;
    }
  }
  return count;
}

/** Filter nodes for legend view-type visibility. Nodes without viewTypes stay visible. */
export function filterNodesByLegendVisibility(
  nodes: GraphNode[],
  hiddenNodeTypes: Set<string>,
): GraphNode[] {
  if (hiddenNodeTypes.size === 0) return nodes;
  return nodes.filter((node) => {
    if (node.viewTypes.length === 0) return true;
    return node.viewTypes.some((vt) => !hiddenNodeTypes.has(vt));
  });
}
