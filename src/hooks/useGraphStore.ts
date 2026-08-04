/**
 * Graph Store – manages the accumulated graph state.
 *
 * Nodes and edges are added incrementally as the user explores.
 * Provides selection state, clear, and remove operations.
 */

import { useCallback, useMemo, useState } from "react";
import type { GraphNode, GraphEdge } from "@/lib/graphTypes";

export interface GraphStoreState {
  nodes: Map<string, GraphNode>;
  edges: Map<string, GraphEdge>;
  selectedElementId: string | null;
  selectedElementType: "node" | "edge" | null;
}

export interface GraphStoreActions {
  /** Add nodes (merges with existing). */
  addNodes: (nodes: GraphNode[]) => void;
  /** Add edges (merges with existing). */
  addEdges: (edges: GraphEdge[]) => void;
  /** Add both nodes and edges at once. */
  addData: (nodes: GraphNode[], edges: GraphEdge[]) => void;
  /** Mark a node as expanded. */
  markExpanded: (nodeId: string) => void;
  /** Select a node or edge. */
  selectElement: (id: string | null, type: "node" | "edge" | null) => void;
  /** Remove specific nodes (and their connected edges). */
  removeNodes: (nodeIds: string[]) => void;
  /** Re-resolve edge labels using the provided name map. */
  resolveEdgeLabels: (nameMap: Map<string, string>) => void;
  /** Clear the entire graph. */
  clearGraph: () => void;
  /** Get the currently selected node. */
  getSelectedNode: () => GraphNode | null;
  /** Get the currently selected edge. */
  getSelectedEdge: () => GraphEdge | null;
}

export type UseGraphStoreReturn = GraphStoreState & GraphStoreActions;

export function useGraphStore(): UseGraphStoreReturn {
  const [nodes, setNodes] = useState<Map<string, GraphNode>>(new Map());
  const [edges, setEdges] = useState<Map<string, GraphEdge>>(new Map());
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [selectedElementType, setSelectedElementType] = useState<
    "node" | "edge" | null
  >(null);

  const addNodes = useCallback((newNodes: GraphNode[]) => {
    setNodes((prev) => {
      const next = new Map(prev);
      for (const node of newNodes) {
        const existing = next.get(node.id);
        if (existing) {
          // viewTypes: if incoming has viewTypes, REPLACE existing
          // (enrichNodes provides authoritative leaf viewTypes)
          if (node.viewTypes.length > 0) {
            existing.viewTypes = [...node.viewTypes];
          }
          // Merge properties
          for (const [key, props] of Object.entries(node.properties)) {
            if (!existing.properties[key]) {
              existing.properties[key] = props;
            } else {
              Object.assign(existing.properties[key], props);
            }
          }
          if (
            existing.label === existing.externalId &&
            node.label !== node.externalId
          ) {
            existing.label = node.label;
          }
          next.set(node.id, { ...existing });
        } else {
          next.set(node.id, node);
        }
      }
      return next;
    });
  }, []);

  const addEdges = useCallback((newEdges: GraphEdge[]) => {
    setEdges((prev) => {
      const next = new Map(prev);
      for (const edge of newEdges) {
        if (!next.has(edge.id)) {
          next.set(edge.id, edge);
        }
      }
      return next;
    });
  }, []);

  const addData = useCallback(
    (newNodes: GraphNode[], newEdges: GraphEdge[]) => {
      addNodes(newNodes);
      addEdges(newEdges);
    },
    [addNodes, addEdges],
  );

  const markExpanded = useCallback((nodeId: string) => {
    setNodes((prev) => {
      const next = new Map(prev);
      const node = next.get(nodeId);
      if (node) {
        next.set(nodeId, { ...node, expanded: true });
      }
      return next;
    });
  }, []);

  const selectElement = useCallback(
    (id: string | null, type: "node" | "edge" | null) => {
      setSelectedElementId(id);
      setSelectedElementType(type);
    },
    [],
  );

  const removeNodes = useCallback((nodeIds: string[]) => {
    const idsToRemove = new Set(nodeIds);
    setNodes((prev) => {
      const next = new Map(prev);
      for (const id of idsToRemove) {
        next.delete(id);
      }
      return next;
    });
    setEdges((prev) => {
      const next = new Map(prev);
      for (const [edgeId, edge] of next) {
        if (idsToRemove.has(edge.source) || idsToRemove.has(edge.target)) {
          next.delete(edgeId);
        }
      }
      return next;
    });
    setSelectedElementId((prev) => {
      if (prev && idsToRemove.has(prev)) return null;
      return prev;
    });
  }, []);

  const resolveEdgeLabels = useCallback((nameMap: Map<string, string>) => {
    if (nameMap.size === 0) return;
    setEdges((prev) => {
      let changed = false;
      const next = new Map(prev);
      for (const [id, edge] of next) {
        if (edge.edgeType) {
          const displayName = nameMap.get(edge.edgeType.externalId);
          if (displayName && edge.label !== displayName) {
            next.set(id, { ...edge, label: displayName });
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const clearGraph = useCallback(() => {
    setNodes(new Map());
    setEdges(new Map());
    setSelectedElementId(null);
    setSelectedElementType(null);
  }, []);

  const getSelectedNode = useCallback((): GraphNode | null => {
    if (!selectedElementId || selectedElementType !== "node") return null;
    return nodes.get(selectedElementId) ?? null;
  }, [nodes, selectedElementId, selectedElementType]);

  const getSelectedEdge = useCallback((): GraphEdge | null => {
    if (!selectedElementId || selectedElementType !== "edge") return null;
    return edges.get(selectedElementId) ?? null;
  }, [edges, selectedElementId, selectedElementType]);

  // Memoize the return value to avoid unnecessary re-renders
  return useMemo(
    () => ({
      nodes,
      edges,
      selectedElementId,
      selectedElementType,
      addNodes,
      addEdges,
      addData,
      markExpanded,
      selectElement,
      removeNodes,
      resolveEdgeLabels,
      clearGraph,
      getSelectedNode,
      getSelectedEdge,
    }),
    [
      nodes,
      edges,
      selectedElementId,
      selectedElementType,
      addNodes,
      addEdges,
      addData,
      markExpanded,
      selectElement,
      removeNodes,
      resolveEdgeLabels,
      clearGraph,
      getSelectedNode,
      getSelectedEdge,
    ],
  );
}
