/**
 * Result Parser – converts CDF instances/query responses into
 * internal GraphNode / GraphEdge objects.
 */

import {
  type GraphNode,
  type GraphEdge,
  makeInstanceId,
} from "./graphTypes";

// ---------------------------------------------------------------------------
// CDF response types (minimal)
// ---------------------------------------------------------------------------

interface CdfNodeItem {
  instanceType: "node";
  space: string;
  externalId: string;
  version?: number;
  properties?: Record<string, Record<string, Record<string, unknown>>>;
}

interface CdfEdgeItem {
  instanceType: "edge";
  space: string;
  externalId: string;
  version?: number;
  type?: { space: string; externalId: string };
  startNode?: { space: string; externalId: string };
  endNode?: { space: string; externalId: string };
  properties?: Record<string, Record<string, Record<string, unknown>>>;
}

type CdfInstanceItem = CdfNodeItem | CdfEdgeItem;

export interface CdfQueryResponse {
  items: Record<string, CdfInstanceItem[]>;
  typing?: Record<string, Record<string, Record<string, unknown>>>;
}

// ---------------------------------------------------------------------------
// Parse query response into GraphNode / GraphEdge
// ---------------------------------------------------------------------------

export interface ParsedGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/**
 * Parse a CDF instances/query response into graph nodes and edges.
 *
 * The response `items` is keyed by the result set name (e.g. "nodes",
 * "edges", "startNodes", "endNodes", "edges_1", "nodes_1", etc.).
 */
export function parseQueryResponse(response: CdfQueryResponse): ParsedGraphData {
  const nodesMap = new Map<string, GraphNode>();
  const edgesMap = new Map<string, GraphEdge>();

  for (const [, items] of Object.entries(response.items)) {
    for (const item of items) {
      if (item.instanceType === "node") {
        const node = parseNode(item as CdfNodeItem);
        const existing = nodesMap.get(node.id);
        if (existing) {
          // Merge properties and view types
          mergeNodeProperties(existing, node);
        } else {
          nodesMap.set(node.id, node);
        }
      } else if (item.instanceType === "edge") {
        const edge = parseEdge(item as CdfEdgeItem);
        if (edge && !edgesMap.has(edge.id)) {
          edgesMap.set(edge.id, edge);
        }
      }
    }
  }

  return {
    nodes: Array.from(nodesMap.values()),
    edges: Array.from(edgesMap.values()),
  };
}

// ---------------------------------------------------------------------------
// Individual parsers
// ---------------------------------------------------------------------------

function parseNode(item: CdfNodeItem): GraphNode {
  const id = makeInstanceId(item.space, item.externalId);
  const { flatProperties, viewTypes } = flattenProperties(item.properties);

  // Try to find a human-readable label
  const label = findLabel(item.externalId, flatProperties);

  return {
    id,
    space: item.space,
    externalId: item.externalId,
    label,
    viewTypes,
    properties: flatProperties,
    expanded: false,
  };
}

function parseEdge(item: CdfEdgeItem): GraphEdge | null {
  if (!item.startNode || !item.endNode) return null;

  const id = makeInstanceId(item.space, item.externalId);
  const source = makeInstanceId(item.startNode.space, item.startNode.externalId);
  const target = makeInstanceId(item.endNode.space, item.endNode.externalId);
  const { flatProperties } = flattenProperties(item.properties);

  const label = item.type?.externalId ?? "relates_to";

  return {
    id,
    space: item.space,
    externalId: item.externalId,
    source,
    target,
    label,
    edgeType: item.type,
    properties: flatProperties,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Flatten the nested CDF properties structure.
 *
 * CDF returns properties as: `{ [viewSpace]: { [viewExternalId/version]: { prop: value } } }`
 * We flatten to: `{ "viewSpace/viewExternalId/version": { prop: value } }`
 */
function flattenProperties(
  properties?: Record<string, Record<string, Record<string, unknown>>>,
): { flatProperties: Record<string, Record<string, unknown>>; viewTypes: string[] } {
  const flatProperties: Record<string, Record<string, unknown>> = {};
  const viewTypes: string[] = [];

  if (!properties) return { flatProperties, viewTypes };

  for (const [viewSpace, viewVersions] of Object.entries(properties)) {
    for (const [viewIdVersion, props] of Object.entries(viewVersions)) {
      const key = `${viewSpace}/${viewIdVersion}`;
      flatProperties[key] = props;
      if (!viewTypes.includes(viewIdVersion)) {
        viewTypes.push(viewIdVersion);
      }
    }
  }

  return { flatProperties, viewTypes };
}

/**
 * Try to find a human-readable label from properties.
 * Looks for common name fields: name, title, description.
 */
function findLabel(
  externalId: string,
  flatProperties: Record<string, Record<string, unknown>>,
): string {
  for (const props of Object.values(flatProperties)) {
    if (typeof props.name === "string" && props.name.trim()) {
      return props.name.trim();
    }
    if (typeof props.title === "string" && props.title.trim()) {
      return props.title.trim();
    }
  }
  return externalId;
}

/**
 * Merge properties from a new node into an existing node.
 */
function mergeNodeProperties(existing: GraphNode, incoming: GraphNode): void {
  // Replace viewTypes if incoming has any (authoritative source)
  if (incoming.viewTypes.length > 0) {
    existing.viewTypes = [...incoming.viewTypes];
  }
  for (const [key, props] of Object.entries(incoming.properties)) {
    if (!existing.properties[key]) {
      existing.properties[key] = props;
    } else {
      Object.assign(existing.properties[key], props);
    }
  }
  // Update label if existing has no good label
  if (existing.label === existing.externalId && incoming.label !== incoming.externalId) {
    existing.label = incoming.label;
  }
}

// ---------------------------------------------------------------------------
// Parse instances/search response
// ---------------------------------------------------------------------------

/**
 * CDF instances/search returns a flat array of items (nodes or edges)
 * with the same shape as individual instance items.
 */
export interface CdfSearchResponse {
  items: CdfInstanceItem[];
  typing?: Record<string, Record<string, Record<string, unknown>>>;
}

/**
 * Parse a CDF instances/search response into graph nodes.
 * Search results are always nodes (instanceType: "node").
 */
export function parseSearchResponse(response: CdfSearchResponse): ParsedGraphData {
  const nodesMap = new Map<string, GraphNode>();

  for (const item of response.items) {
    if (item.instanceType === "node") {
      const node = parseNode(item as CdfNodeItem);
      const existing = nodesMap.get(node.id);
      if (existing) {
        mergeNodeProperties(existing, node);
      } else {
        nodesMap.set(node.id, node);
      }
    }
  }

  return {
    nodes: Array.from(nodesMap.values()),
    edges: [],
  };
}
