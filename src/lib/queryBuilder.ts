/**
 * Dynamic Query Builder for CDF instances/query API.
 *
 * Generates JSON payloads for:
 * - Node search (by View + filter)
 * - Edge expansion (1-hop and N-hop)
 * - Direct relation traversal
 */

import type {
  ExpansionParams,
  NodeSearchParams,
  ViewReference,
  InstanceId,
} from "./graphTypes";
import { appConfig } from "./appConfig";

// ---------------------------------------------------------------------------
// Types for the CDF query payload
// ---------------------------------------------------------------------------

interface QueryWith {
  [key: string]:
    | { nodes: NodeExpression }
    | { edges: EdgeExpression };
}

interface NodeExpression {
  filter?: unknown;
  from?: string;
  through?: {
    view: { type: "view"; space: string; externalId: string; version: string };
    identifier: string;
  };
  chainTo?: "destination" | "source";
}

interface EdgeExpression {
  from?: string;
  type?: { space: string; externalId: string };
  direction?: "outwards" | "inwards";
  filter?: unknown;
  nodeFilter?: unknown;
  chainTo?: "destination" | "source";
}

interface SelectSource {
  source: {
    type: "view";
    space: string;
    externalId: string;
    version: string;
  };
  properties?: string[];
}

interface QuerySelect {
  [key: string]: {
    sources?: SelectSource[];
    sort?: unknown[];
    limit?: number;
  };
}

export interface CdfQueryPayload {
  with: QueryWith;
  select: QuerySelect;
  parameters?: {
    limit?: number;
  };
  cursors?: Record<string, string | null>;
}

// ---------------------------------------------------------------------------
// Node search query
// ---------------------------------------------------------------------------

/**
 * Build a query to search/list nodes of a given View.
 */
export function buildNodeSearchQuery(params: NodeSearchParams): CdfQueryPayload {
  const { view, filter, limit = appConfig.expansion.nodeLimit } = params;

  const nodeFilter: unknown = filter ?? {
    hasData: [
      {
        type: "view" as const,
        space: view.space,
        externalId: view.externalId,
        version: view.version,
      },
    ],
  };

  return {
    with: {
      nodes: {
        nodes: {
          filter: nodeFilter,
        },
      },
    },
    select: {
      nodes: {
        sources: [
          {
            source: {
              type: "view",
              space: view.space,
              externalId: view.externalId,
              version: view.version,
            },
            properties: ["*"],
          },
        ],
        limit,
      },
    },
  };
}

// ---------------------------------------------------------------------------
// 1-hop expansion query
// ---------------------------------------------------------------------------

/**
 * Build a query that expands from a set of start nodes via edges.
 *
 * The query has 3 result sets:
 *   - `startNodes`: the origin nodes (filtered by externalId)
 *   - `edges`: edges from/to the start nodes
 *   - `endNodes`: the nodes at the other end of the edges
 */
export function buildExpansionQuery(params: ExpansionParams): CdfQueryPayload {
  const {
    startNodes,
    edgeType,
    direction = "outwards",
    edgeView,
    nodeView,
    nodeViews,
    edgeViews,
  } = params;

  // Build filter for start nodes
  const startNodeFilter = buildInstanceFilter(startNodes);

  // Edge expression
  const edgeExpr: EdgeExpression = {
    from: "startNodes",
    direction,
  };
  if (edgeType) {
    edgeExpr.type = edgeType;
  }

  // End nodes expression – chain from edges
  const endNodeExpr: NodeExpression = {
    from: "edges",
    chainTo: "destination",
  };

  const withClause: QueryWith = {
    startNodes: {
      nodes: {
        filter: startNodeFilter,
      },
    },
    edges: {
      edges: edgeExpr,
    },
    endNodes: {
      nodes: endNodeExpr,
    },
  };

  // Select clause
  const selectClause: QuerySelect = {
    startNodes: {
      limit: startNodes.length,
    },
    edges: {
      limit: appConfig.expansion.edgeLimit,
    },
    endNodes: {
      limit: appConfig.expansion.nodeLimit,
    },
  };

  // Build node sources: prefer nodeViews (array), fall back to nodeView (single)
  const nodeSources = buildSelectSources(nodeViews, nodeView);
  const edgeSources = buildSelectSources(edgeViews, edgeView);

  if (edgeSources.length > 0) {
    selectClause.edges.sources = edgeSources;
  }

  if (nodeSources.length > 0) {
    selectClause.endNodes.sources = nodeSources;
    selectClause.startNodes.sources = nodeSources;
  }

  return {
    with: withClause,
    select: selectClause,
  };
}

// ---------------------------------------------------------------------------
// N-hop expansion query
// ---------------------------------------------------------------------------

/**
 * Build a multi-hop expansion query.
 *
 * Each hop adds a pair of result sets: `edges_N` and `nodes_N`.
 */
export function buildNHopExpansionQuery(params: ExpansionParams): CdfQueryPayload {
  const {
    startNodes,
    edgeType,
    direction = "outwards",
    hops = appConfig.expansion.defaultHops,
    edgeView,
    nodeView,
    nodeViews,
    edgeViews,
  } = params;

  const startNodeFilter = buildInstanceFilter(startNodes);

  const withClause: QueryWith = {
    startNodes: {
      nodes: {
        filter: startNodeFilter,
      },
    },
  };

  const selectClause: QuerySelect = {
    startNodes: {
      limit: startNodes.length,
    },
  };

  const nodeSources = buildSelectSources(nodeViews, nodeView);
  const edgeSources = buildSelectSources(edgeViews, edgeView);

  let previousNodeKey = "startNodes";

  for (let hop = 1; hop <= hops; hop++) {
    const edgeKey = `edges_${hop}`;
    const nodeKey = `nodes_${hop}`;

    const edgeExpr: EdgeExpression = {
      from: previousNodeKey,
      direction,
    };
    if (edgeType) {
      edgeExpr.type = edgeType;
    }

    withClause[edgeKey] = { edges: edgeExpr };
    withClause[nodeKey] = {
      nodes: {
        from: edgeKey,
        chainTo: "destination",
      },
    };

    selectClause[edgeKey] = { limit: appConfig.expansion.edgeLimit };
    selectClause[nodeKey] = { limit: appConfig.expansion.nodeLimit };

    if (edgeSources.length > 0) {
      selectClause[edgeKey].sources = edgeSources;
    }

    if (nodeSources.length > 0) {
      selectClause[nodeKey].sources = nodeSources;
    }

    previousNodeKey = nodeKey;
  }

  // Also add view source for start nodes
  if (nodeSources.length > 0) {
    selectClause.startNodes.sources = nodeSources;
  }

  return {
    with: withClause,
    select: selectClause,
  };
}

// ---------------------------------------------------------------------------
// Direct relation traversal query
// ---------------------------------------------------------------------------

/**
 * Build a query to follow a direct relation property on a node.
 *
 * Uses the `through` mechanism to traverse from a node to related nodes
 * via a direct relation property defined in a View.
 */
export function buildDirectRelationQuery(
  startNodes: InstanceId[],
  sourceView: ViewReference,
  propertyIdentifier: string,
  targetView?: ViewReference,
): CdfQueryPayload {
  const startNodeFilter = buildInstanceFilter(startNodes);

  const withClause: QueryWith = {
    startNodes: {
      nodes: {
        filter: startNodeFilter,
      },
    },
    relatedNodes: {
      nodes: {
        from: "startNodes",
        through: {
          view: {
            type: "view",
            space: sourceView.space,
            externalId: sourceView.externalId,
            version: sourceView.version,
          },
          identifier: propertyIdentifier,
        },
      },
    },
  };

  // startNodes: no sources needed (already in graph).
  // relatedNodes: if targetView is known from the View definition,
  // include it as a source so CDF returns properties (incl. name)
  // in a single query — no need for a separate enrichNodes call.
  const selectClause: QuerySelect = {
    startNodes: {
      limit: startNodes.length,
    },
    relatedNodes: {
      limit: appConfig.expansion.directRelationLimit,
      ...(targetView && {
        sources: [{
          source: {
            type: "view" as const,
            space: targetView.space,
            externalId: targetView.externalId,
            version: targetView.version,
          },
          properties: ["*"],
        }],
      }),
    },
  };

  return {
    with: withClause,
    select: selectClause,
  };
}

// ---------------------------------------------------------------------------
// Reverse direct relation via filter (for list-type direct relations)
// ---------------------------------------------------------------------------

/**
 * Build a query to find nodes that reference the given start nodes via a
 * list-type direct relation property.
 *
 * CDF does not support `through` traversal for list-type direct relations
 * (`Cannot traverse lists of direct relations inwards`).
 * Instead, we query the *referencing* view directly, filtering on the
 * direct relation property that contains the start node references.
 *
 * @param startNodes  - The nodes being referenced (the "target" side)
 * @param throughView - The view that *owns* the direct relation property
 * @param throughIdentifier - The property name on throughView
 */
export function buildReverseDirectRelationFilterQuery(
  startNodes: InstanceId[],
  throughView: ViewReference,
  throughIdentifier: string,
): CdfQueryPayload {
  // Build a filter: the direct relation property on throughView contains
  // any of the start node references.
  // For list-type DR: containsAny filter on the property
  // For single DR: equals / in filter
  //
  // CDF filter for "property in list of values":
  //   { "containsAny": { "property": [...], "values": [...] } }
  const propertyPath = [
    throughView.space,
    `${throughView.externalId}/${throughView.version}`,
    throughIdentifier,
  ];

  const nodeRefs = startNodes.map((n) => ({
    space: n.space,
    externalId: n.externalId,
  }));

  const filter =
    nodeRefs.length === 1
      ? { containsAny: { property: propertyPath, values: nodeRefs } }
      : { containsAny: { property: propertyPath, values: nodeRefs } };

  const withClause: QueryWith = {
    referencingNodes: {
      nodes: {
        filter,
      },
    },
  };

  const selectClause: QuerySelect = {
    referencingNodes: {
      limit: appConfig.expansion.reverseDirectRelationLimit,
      sources: [
        {
          source: {
            type: "view" as const,
            space: throughView.space,
            externalId: throughView.externalId,
            version: throughView.version,
          },
          properties: ["*"],
        },
      ],
    },
  };

  return {
    with: withClause,
    select: selectClause,
  };
}

// ---------------------------------------------------------------------------
// Fetch nodes by explicit InstanceId list
// ---------------------------------------------------------------------------

/**
 * Build a query to fetch specific nodes by their InstanceIds.
 *
 * Used for list-type forward direct relations where `through` traversal
 * is not supported by CDF. The caller reads the property value (an array
 * of node references) and passes them here.
 */
export function buildNodesByIdsQuery(
  targetNodes: InstanceId[],
  targetView?: ViewReference,
): CdfQueryPayload {
  const filter = buildInstanceFilter(targetNodes);

  const withClause: QueryWith = {
    targetNodes: {
      nodes: { filter },
    },
  };

  const selectClause: QuerySelect = {
    targetNodes: {
      limit: targetNodes.length,
      ...(targetView && {
        sources: [{
          source: {
            type: "view" as const,
            space: targetView.space,
            externalId: targetView.externalId,
            version: targetView.version,
          },
          properties: ["*"],
        }],
      }),
    },
  };

  return { with: withClause, select: selectClause };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Build select sources from an array of views (or a single view fallback).
 */
function buildSelectSources(
  views?: ViewReference[],
  singleView?: ViewReference,
): SelectSource[] {
  if (views && views.length > 0) {
    return views.map((v) => ({
      source: {
        type: "view" as const,
        space: v.space,
        externalId: v.externalId,
        version: v.version,
      },
    }));
  }
  if (singleView) {
    return [
      {
        source: {
          type: "view" as const,
          space: singleView.space,
          externalId: singleView.externalId,
          version: singleView.version,
        },
      },
    ];
  }
  return [];
}

/**
 * Build a filter that matches a set of instance IDs.
 */
function buildInstanceFilter(instances: InstanceId[]): unknown {
  if (instances.length === 1) {
    return {
      and: [
        {
          equals: {
            property: ["node", "externalId"],
            value: instances[0].externalId,
          },
        },
        {
          equals: {
            property: ["node", "space"],
            value: instances[0].space,
          },
        },
      ],
    };
  }

  // Multiple instances – use OR
  return {
    or: instances.map((inst) => ({
      and: [
        {
          equals: {
            property: ["node", "externalId"],
            value: inst.externalId,
          },
        },
        {
          equals: {
            property: ["node", "space"],
            value: inst.space,
          },
        },
      ],
    })),
  };
}
