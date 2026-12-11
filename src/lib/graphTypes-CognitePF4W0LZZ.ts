/**
 * Core type definitions for the CDF Graph Data Viewer.
 *
 * These types model the CDF Data Modeling concepts (Spaces, Views, Data Models,
 * Nodes, Edges) and the internal graph representation used by the force-graph renderer.
 */

// ---------------------------------------------------------------------------
// CDF Data Modeling references
// ---------------------------------------------------------------------------

/** A reference to a CDF View (space + externalId + version). */
export interface ViewReference {
  space: string;
  externalId: string;
  version: string;
  type?: "view";
}

/** A reference to a CDF Data Model. */
export interface DataModelReference {
  space: string;
  externalId: string;
  version: string;
}

/** Minimal representation of a CDF Data Model returned by the API. */
export interface DataModelInfo {
  space: string;
  externalId: string;
  version: string;
  name?: string;
  description?: string;
  views: ViewReference[];
}

/** A property definition inside a View. */
export interface ViewPropertyDefinition {
  name?: string;
  description?: string;
  type?: PropertyType;
  nullable?: boolean;
  /** For direct relations – the target view. */
  source?: ViewReference;
  /** For edge connections – the edge view describing the connecting edge type. */
  edgeSource?: ViewReference;
  /** Container mapping. */
  container?: {
    type: "container";
    space: string;
    externalId: string;
  };
  containerPropertyIdentifier?: string;
  /** For reverse direct relations. */
  through?: {
    source: ViewReference;
    identifier: string;
  };
  connectionType?: string;
}

export interface PropertyType {
  type: string;
  list?: boolean;
  collation?: string;
  container?: {
    type: "container";
    space: string;
    externalId: string;
  };
}

/** Full view definition including properties. */
export interface ViewDefinition {
  space: string;
  externalId: string;
  version: string;
  name?: string;
  description?: string;
  usedFor?: "node" | "edge" | "all";
  writable?: boolean;
  implements?: ViewReference[];
  properties: Record<string, ViewPropertyDefinition>;
  filter?: unknown;
}

// ---------------------------------------------------------------------------
// Internal graph model (fed into the force-graph renderer)
// ---------------------------------------------------------------------------

/** A node in the graph viewer. */
export interface GraphNode {
  /** Unique id: `${space}:${externalId}` */
  id: string;
  space: string;
  externalId: string;
  /** Human-readable label (name or externalId). */
  label: string;
  /** The View type(s) this node belongs to. */
  viewTypes: string[];
  /** All properties keyed by `viewSpace/viewExternalId/version`. */
  properties: Record<string, Record<string, unknown>>;
  /** Whether this node has been expanded (neighbours fetched). */
  expanded?: boolean;
  /** Overview loader: data model that first listed this node (handoff provenance). */
  loaderDataModel?: { space: string; externalId: string; version: string; name?: string };
  /** Overview loader: view that first listed this node (handoff provenance). */
  loaderView?: { space: string; externalId: string; version: string; name?: string };
}

/** An edge in the graph viewer. */
export interface GraphEdge {
  /** Unique id: `${space}:${externalId}` */
  id: string;
  space: string;
  externalId: string;
  /** Source node id (`space:externalId`). */
  source: string;
  /** Target node id (`space:externalId`). */
  target: string;
  /** Edge type label. */
  label: string;
  /** Edge type reference. */
  edgeType?: { space: string; externalId: string };
  /** Properties keyed by view. */
  properties: Record<string, Record<string, unknown>>;
  /** Whether this is a CDF edge or a virtual direct-relation edge. */
  relationType?: "edge" | "directRelation";
}

/** An origin node entry for history tracking. */
export interface OriginEntry {
  id: string;
  space: string;
  externalId: string;
  label: string;
  timestamp: number;
  /** Data model that was selected when this origin was created. */
  dataModel?: { space: string; externalId: string; version: string; name?: string };
  /** View used to search for this origin node. */
  searchView?: { space: string; externalId: string; version: string; name?: string };
  /** View types assigned to this node. */
  viewTypes?: string[];
}

/** The complete graph state. */
export interface GraphState {
  nodes: Map<string, GraphNode>;
  edges: Map<string, GraphEdge>;
  selectedElementId: string | null;
  selectedElementType: "node" | "edge" | null;
}

// ---------------------------------------------------------------------------
// Query-related types
// ---------------------------------------------------------------------------

/** Identifies a specific instance (node or edge). */
export interface InstanceId {
  space: string;
  externalId: string;
}

/** Direction for edge traversal. */
export type TraversalDirection = "outwards" | "inwards";

/** Parameters for expanding neighbours of a node. */
export interface ExpansionParams {
  /** The node(s) to expand from. */
  startNodes: InstanceId[];
  /** Optional: restrict to specific edge types. */
  edgeType?: { space: string; externalId: string };
  /** Direction of traversal. */
  direction?: TraversalDirection;
  /** Number of hops (default 1). */
  hops?: number;
  /** Optional: View to use for reading edge properties. */
  edgeView?: ViewReference;
  /** Optional: View to use for reading target node properties. */
  nodeView?: ViewReference;
  /** Optional: Multiple views to use as sources for node properties. */
  nodeViews?: ViewReference[];
  /** Optional: Multiple views to use as sources for edge properties. */
  edgeViews?: ViewReference[];
  /** Instance spaces to search in. */
  instanceSpaces?: string[];
}

/** Parameters for searching nodes. */
export interface NodeSearchParams {
  /** The View to search in. */
  view: ViewReference;
  /** Text query. */
  query?: string;
  /** Filters. */
  filter?: unknown;
  /** Max results. */
  limit?: number;
  /** Instance spaces to restrict to. */
  instanceSpaces?: string[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Create a unique node/edge id from space + externalId. */
export function makeInstanceId(space: string, externalId: string): string {
  return `${space}:${externalId}`;
}

/** Parse a node/edge id back to space + externalId. */
export function parseInstanceId(id: string): InstanceId {
  const idx = id.indexOf(":");
  return {
    space: id.substring(0, idx),
    externalId: id.substring(idx + 1),
  };
}

/** Create a view key string for property grouping. */
export function makeViewKey(ref: ViewReference): string {
  return `${ref.space}/${ref.externalId}/${ref.version}`;
}

/** Colour palette for view types (nodes). */
export const VIEW_COLOURS: string[] = [
  "#2563EB", // blue
  "#0F766E", // teal
  "#7C3AED", // violet
  "#C2410C", // orange
  "#15803D", // green
  "#BE123C", // rose
  "#4338CA", // indigo
  "#0369A1", // sky
  "#A16207", // ochre
  "#4B5563", // neutral
];

/** Colour palette for relation types (edges). */
export const RELATION_COLOURS: string[] = [
  "#64748B", // slate
  "#2563EB", // blue
  "#0F766E", // teal
  "#7C3AED", // violet
  "#C2410C", // orange
  "#15803D", // green
  "#BE123C", // rose
  "#0369A1", // sky
  "#4B5563", // neutral
];

/** Direct relation colour constant. */
export const DIRECT_RELATION_COLOUR = "#D97706"; // amber-600

export interface RelationStyle {
  colour: string;
  lineStyle: "solid" | "dashed";
  dashPattern?: number[];
  width: number;
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/** Get a deterministic colour for a view type string. */
export function getViewColour(viewType: string): string {
  return VIEW_COLOURS[hashString(viewType) % VIEW_COLOURS.length];
}

function hex(n: number): string {
  return Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");
}

/**
 * Darken a hex color by a factor (0-1). Used for node borders.
 */
export function darkenColour(baseColour: string, factor: number): string {
  const r = parseInt(baseColour.slice(1, 3), 16);
  const g = parseInt(baseColour.slice(3, 5), 16);
  const b = parseInt(baseColour.slice(5, 7), 16);
  return `#${hex(r * (1 - factor))}${hex(g * (1 - factor))}${hex(b * (1 - factor))}`;
}

/** Get a deterministic colour for a relation type string. */
export function getRelationColour(relationType: string): string {
  return RELATION_COLOURS[hashString(relationType) % RELATION_COLOURS.length];
}

/**
 * Get deterministic style for a relation type.
 * Regular edges: solid line, color varies per type.
 * Direct relations: uniform dashed line, amber color (semantic distinction).
 */
export function getRelationStyle(
  relationType: string,
  isDirectRelation = false,
): RelationStyle {
  if (isDirectRelation) {
    return {
      colour: DIRECT_RELATION_COLOUR,
      lineStyle: "dashed",
      dashPattern: [6, 3],
      width: 2.0,
    };
  }

  return {
    colour: getRelationColour(relationType),
    lineStyle: "solid",
    width: 2.4,
  };
}

// ---------------------------------------------------------------------------
// CogniteCore Data Model helpers
// ---------------------------------------------------------------------------

/** Space identifier for the Cognite Core Data Model. */
export const COGNITE_CORE_SPACE = "cdf_cdm";

/**
 * CogniteCore views excluded from the search view selector by default.
 * These represent 3D, image, and visualization artifacts — not useful
 * as entity search starting points for graph traversal.
 */
export const COGNITE_CORE_EXCLUDED_VIEW_EXTERNAL_IDS = new Set([
  "Cognite3DModel",
  "Cognite3DObject",
  "CogniteCADModel",
  "CogniteCADRevision",
  "CogniteCADNode",
  "CogniteCADObject",
  "CognitePointCloudModel",
  "CognitePointCloudRevision",
  "CognitePointCloudObject",
  "CogniteImage360",
  "CogniteImage360Collection",
  "CogniteImage360Annotation",
  "CogniteRevisionProperties",
]);

/** Returns true if a view is a CogniteCore 3D/image view to exclude from search. */
export function isCogniteCore3DView(space: string, externalId: string): boolean {
  return (
    space === COGNITE_CORE_SPACE &&
    COGNITE_CORE_EXCLUDED_VIEW_EXTERNAL_IDS.has(externalId)
  );
}

/**
 * CogniteDescribable is a CDF container (not a view).
 * Properties like `name`, `description`, `tags`, `aliases` are mapped
 * through each custom view that references this container.
 * The `name` property is available via the search view's inherited properties.
 */
