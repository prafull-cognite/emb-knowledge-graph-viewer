/**
 * Hook for executing CDF graph queries (search, expand, direct relation).
 *
 * Provides mutation-style functions that add results to the graph store.
 */

import { useCallback, useState } from "react";
import type { CogniteClient } from "@cognite/sdk";
import { appConfig } from "@/lib/appConfig";
import type {
  ExpansionParams,
  GraphEdge,
  GraphNode,
  InstanceId,
  NodeSearchParams,
  ViewDefinition,
  ViewReference,
} from "@/lib/graphTypes";
import { makeInstanceId } from "@/lib/graphTypes";
import {
  buildExpansionQuery,
  buildNHopExpansionQuery,
  buildDirectRelationQuery,
  buildReverseDirectRelationFilterQuery,
  buildNodesByIdsQuery,
} from "@/lib/queryBuilder";
import {
  parseQueryResponse,
  parseSearchResponse,
  type CdfQueryResponse,
  type CdfSearchResponse,
  type ParsedGraphData,
} from "@/lib/resultParser";
import type { ViewInheritanceIndex } from "@/hooks/useViewDefinitions";
import { makeViewKey } from "@/hooks/useViewDefinitions";

// ---------------------------------------------------------------------------
// instances/inspect types
// ---------------------------------------------------------------------------

/** Result of enrichNodes, including inspect metadata for downstream use. */
export interface EnrichResult {
  nodes: GraphNode[];
  /**
   * nodeId → all DM ViewDefinition[] confirmed by instances/inspect.
   * Includes both leaf and parent views within the data model.
   * Used by Step 4 (direct relation expansion) to know which views
   * to query for each node's own direct relations.
   */
  nodeInvolvedViews: Map<string, ViewDefinition[]>;
}

interface InspectResponseItem {
  instanceType: "node" | "edge";
  externalId: string;
  space: string;
  inspectionResults: {
    involvedViews: ViewReference[];
  };
}

interface InspectResponse {
  items: InspectResponseItem[];
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

interface UseGraphQueryReturn {
  /** Search for nodes by view + optional text. */
  searchNodes: (params: NodeSearchParams) => Promise<ParsedGraphData>;
  /** Expand neighbours of a node (1-hop). */
  expandNode: (params: ExpansionParams) => Promise<ParsedGraphData>;
  /** Expand neighbours N hops. */
  expandNHop: (params: ExpansionParams) => Promise<ParsedGraphData>;
  /** Follow a direct relation property. */
  followDirectRelation: (
    startNodes: InstanceId[],
    sourceView: ViewReference,
    propertyIdentifier: string,
    targetView?: ViewReference,
    displayName?: string,
    connectionType?: string,
    through?: { source: ViewReference; identifier: string },
    listTargetIds?: InstanceId[],
  ) => Promise<ParsedGraphData>;
  /**
   * Enrich nodes: assign viewTypes and fetch name via inspect + query.
   *
   * Returns enriched nodes AND the per-node inspect results (all DM views)
   * so callers can use them for direct relation expansion.
   */
  enrichNodes: (
    nodes: GraphNode[],
    dataModelViews: ViewDefinition[],
    viewIndex?: ViewInheritanceIndex,
  ) => Promise<EnrichResult>;
  /** Whether a query is currently running. */
  isLoading: boolean;
  /** Last error, if any. */
  error: string | null;
}

export function useGraphQuery(sdk: CogniteClient | null): UseGraphQueryReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const executeQuery = useCallback(
    async (payload: unknown, options?: { silent?: boolean }): Promise<ParsedGraphData> => {
      if (!sdk) throw new Error("SDK not available");

      setIsLoading(true);
      if (!options?.silent) setError(null);

      try {
        const response = await sdk.post<CdfQueryResponse>(
          `/api/v1/projects/${sdk.project}/models/instances/query`,
          { data: payload },
        );
        return parseQueryResponse(response.data);
      } catch (err) {
        if (!options?.silent) {
          const message =
            err instanceof Error ? err.message : "Query failed";
          setError(message);
        }
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [sdk],
  );

  /**
   * Search nodes using the SDK's built-in instances.search() method.
   */
  const searchNodes = useCallback(
    async (params: NodeSearchParams): Promise<ParsedGraphData> => {
      if (!sdk) throw new Error("SDK not available");

      setIsLoading(true);
      setError(null);

      try {
        const { view, query, filter, limit = appConfig.search.defaultSearchLimit } = params;

        const searchParams: Parameters<typeof sdk.instances.search>[0] = {
          view: {
            type: "view",
            space: view.space,
            externalId: view.externalId,
            version: view.version,
          },
          instanceType: "node",
          limit,
        };

        if (query && query.trim()) {
          searchParams.query = query.trim();
        }

        if (filter) {
          searchParams.filter = filter as typeof searchParams.filter;
        }

        const response = await sdk.instances.search(searchParams);

        return parseSearchResponse(
          response as unknown as CdfSearchResponse,
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Search failed";
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [sdk],
  );

  const expandNode = useCallback(
    async (params: ExpansionParams): Promise<ParsedGraphData> => {
      const payload = buildExpansionQuery(params);
      return executeQuery(payload);
    },
    [executeQuery],
  );

  const expandNHop = useCallback(
    async (params: ExpansionParams): Promise<ParsedGraphData> => {
      const payload = buildNHopExpansionQuery(params);
      return executeQuery(payload);
    },
    [executeQuery],
  );

  const followDirectRelation = useCallback(
    async (
      startNodes: InstanceId[],
      sourceView: ViewReference,
      propertyIdentifier: string,
      targetView?: ViewReference,
      displayName?: string,
      connectionType?: string,
      through?: { source: ViewReference; identifier: string },
      listTargetIds?: InstanceId[],
    ): Promise<ParsedGraphData> => {
      const isReverse = connectionType === "multi_reverse_direct_relation";

      let result: ParsedGraphData;

      if (listTargetIds && listTargetIds.length > 0) {
        // ---------------------------------------------------------------
        // List-type forward direct relation — `through` traversal is not
        // supported by CDF for list DR. Instead, fetch the target nodes
        // directly by their InstanceIds (read from the property value).
        // ---------------------------------------------------------------
        const payload = buildNodesByIdsQuery(listTargetIds, targetView);
        result = await executeQuery(payload, { silent: true });
      } else if (isReverse && through) {
        // ---------------------------------------------------------------
        // Reverse direct relation — the `through` must reference the
        // *original* direct relation property on the *referencing* view
        // (through.source / through.identifier), NOT the reverse property
        // on the current view.
        // If `through` fails (e.g. list-type DR), fall back to
        // `containsAny` filter on the referencing view's property.
        // ---------------------------------------------------------------
        try {
          const throughPayload = buildDirectRelationQuery(
            startNodes,
            through.source,       // referencing view
            through.identifier,   // original DR property name
            targetView,
          );
          result = await executeQuery(throughPayload, { silent: true });
        } catch {
          // Fallback: filter-based query (containsAny)
          const filterPayload = buildReverseDirectRelationFilterQuery(
            startNodes,
            through.source,
            through.identifier,
          );
          result = await executeQuery(filterPayload, { silent: true });
        }
      } else {
        // ---------------------------------------------------------------
        // Forward direct relation — standard `through` traversal
        // ---------------------------------------------------------------
        const payload = buildDirectRelationQuery(
          startNodes,
          sourceView,
          propertyIdentifier,
          targetView,
        );
        result = await executeQuery(payload, { silent: true });
      }

      // Identify start vs related nodes
      const startIdSet = new Set(
        startNodes.map((n) => makeInstanceId(n.space, n.externalId)),
      );

      // If targetView was provided and CDF returned properties,
      // set viewTypes on related nodes so enrichNodes can skip them.
      const viewForType = isReverse && through ? through.source : targetView;
      if (viewForType) {
        const viewTypeStr = `${viewForType.externalId}/${viewForType.version}`;
        for (const node of result.nodes) {
          if (!startIdSet.has(node.id) && node.viewTypes.length === 0) {
            node.viewTypes = [viewTypeStr];
          }
        }
      }

      // Synthesise edges for results that only return nodes (no edges).
      //
      // For reverse direct relations the edge direction is flipped:
      //   relatedNode --[propertyName]--> startNode
      // because the *related* node is the one that holds the direct
      // relation property pointing at the start node.
      //
      // The label uses the through.identifier (original property name)
      // for reverse relations, or displayName/propertyIdentifier for forward.
      if (result.edges.length === 0 && result.nodes.length > 0) {
        const relatedNodes = result.nodes.filter((n) => !startIdSet.has(n.id));
        const label =
          isReverse && through
            ? (displayName ?? through.identifier)
            : (displayName ?? propertyIdentifier);

        for (const startNode of startNodes) {
          const originId = makeInstanceId(startNode.space, startNode.externalId);
          for (const relNode of relatedNodes) {
            const edgeSource = isReverse ? relNode.id : originId;
            const edgeTarget = isReverse ? originId : relNode.id;
            const edgePropId = isReverse && through ? through.identifier : propertyIdentifier;
            const syntheticEdge: GraphEdge = {
              id: `dr:${edgeSource}:${edgePropId}:${edgeTarget}`,
              space: startNode.space,
              externalId: `${edgeSource}:${edgePropId}:${edgeTarget}`,
              source: edgeSource,
              target: edgeTarget,
              label,
              relationType: "directRelation",
              properties: {},
            };
            result.edges.push(syntheticEdge);
          }
        }
      } else {
        // If CDF did return edges, tag them as direct relations
        for (const edge of result.edges) {
          edge.relationType = "directRelation";
          edge.label = displayName ?? propertyIdentifier;
        }
      }

      return result;
    },
    [executeQuery],
  );

  // -----------------------------------------------------------------------
  // enrichNodes — simple per-node inspect + query
  // -----------------------------------------------------------------------

  const enrichNodes = useCallback(
    async (
      nodes: GraphNode[],
      dataModelViews: ViewDefinition[],
      _viewIndex?: ViewInheritanceIndex,
    ): Promise<EnrichResult> => {
      const emptyResult: EnrichResult = { nodes, nodeInvolvedViews: new Map() };
      if (!sdk || nodes.length === 0 || dataModelViews.length === 0)
        return emptyResult;

      // --- helpers --------------------------------------------------------

      // Lookup map: viewKey → ViewDefinition
      const viewByKey = new Map(dataModelViews.map((v) => [makeViewKey(v), v]));

      // Among a set of DM ViewDefinitions, remove parents that are
      // implemented by another view in the same set → keep only leaves.
      function pickLeafViews(defs: ViewDefinition[]): ViewDefinition[] {
        const parentKeys = new Set<string>();
        for (const d of defs) {
          if (d.implements) {
            for (const p of d.implements) parentKeys.add(makeViewKey(p));
          }
        }
        const leaves = defs.filter(
          (d) => !parentKeys.has(makeViewKey(d)) && d.usedFor !== "edge",
        );
        return leaves.length > 0 ? leaves : defs.filter((d) => d.usedFor !== "edge");
      }

      // Apply enrichment result to a node
      function applyEnrichment(node: GraphNode, parsed: ParsedGraphData) {
        for (const en of parsed.nodes) {
          if (en.id !== node.id) continue;
          for (const [key, props] of Object.entries(en.properties)) {
            if (!node.properties[key]) {
              node.properties[key] = props;
            } else {
              Object.assign(node.properties[key], props);
            }
          }
          if (node.label === node.externalId && en.label !== en.externalId) {
            node.label = en.label;
          }
        }
      }

      // --- step 1: filter & deduplicate ------------------------------------

      const seenIds = new Set<string>();
      const needsEnrich = nodes.filter((n) => {
        if (seenIds.has(n.id)) return false;
        seenIds.add(n.id);
        return n.viewTypes.length === 0 || n.label === n.externalId;
      });
      if (needsEnrich.length === 0) return emptyResult;

      console.log("[enrichNodes] needsEnrich:", needsEnrich.length, "nodes:", needsEnrich.map((n) => n.id));

      const nodeLeafViewMap = new Map<string, ViewDefinition[]>();
      // All DM views per node (for direct relation expansion in Step 4)
      const nodeAllDmViewMap = new Map<string, ViewDefinition[]>();

      try {
        // --- step 2: instances/inspect (batched, max 1000) ----------------

        const batchSize = appConfig.enrich.inspectBatchSize;
        for (let i = 0; i < needsEnrich.length; i += batchSize) {
          const batch = needsEnrich.slice(i, i + batchSize);
          const resp = await sdk.post<InspectResponse>(
            `/api/v1/projects/${sdk.project}/models/instances/inspect`,
            {
              data: {
                inspectionOperations: { involvedViews: { allVersions: false } },
                items: batch.map((n) => ({
                  instanceType: "node" as const,
                  externalId: n.externalId,
                  space: n.space,
                })),
              },
            },
          );

          for (const item of resp.data.items) {
            const nodeId = makeInstanceId(item.space, item.externalId);
            const involvedViews = item.inspectionResults.involvedViews ?? [];

            // Keep only views that exist in the data model
            const dmDefs = involvedViews
              .map((v) => viewByKey.get(makeViewKey(v)))
              .filter((d): d is ViewDefinition => d !== undefined);

            console.log(`[enrichNodes] inspect ${nodeId}: involvedViews=`, involvedViews.map((v) => `${v.space}/${v.externalId}/${v.version}`));
            console.log(`[enrichNodes] inspect ${nodeId}: dmDefs=`, dmDefs.map((d) => `${d.space}/${d.externalId}/${d.version}`));

            if (dmDefs.length === 0) continue;

            // Store ALL DM views for direct relation expansion
            nodeAllDmViewMap.set(nodeId, dmDefs);

            // Among DM views, pick leaf views only (for viewTypes + property fetch)
            const leafDefs = pickLeafViews(dmDefs);
            console.log(`[enrichNodes] inspect ${nodeId}: leafDefs=`, leafDefs.map((d) => `${d.space}/${d.externalId}/${d.version}`));
            nodeLeafViewMap.set(nodeId, leafDefs);
          }
        }

        // --- step 3: assign viewTypes -------------------------------------

        for (const node of needsEnrich) {
          const leafDefs = nodeLeafViewMap.get(node.id);
          if (!leafDefs || leafDefs.length === 0) continue;
          node.viewTypes = leafDefs.map((d) => `${d.externalId}/${d.version}`);
        }

        // --- step 4: fetch properties (batch by view) ----------------------
        //
        // Nodes with the same leaf view are queried together in a single
        // `instances/query` call, drastically reducing API round-trips.
        //
        // Strategy:
        //  1. Build a prioritised view list per node (leaf → parent).
        //  2. Group nodes by their first (highest-priority) view.
        //  3. Batch-query each group in one API call.
        //  4. For nodes that still lack a `name`, try the next view in their
        //     priority list (grouped again, so still batch-efficient).

        // Build nodeId → ordered view list to try
        const nodeViewPriority = new Map<string, ViewDefinition[]>();
        for (const node of needsEnrich) {
          const leafDefs = nodeLeafViewMap.get(node.id);
          if (!leafDefs || leafDefs.length === 0) continue;
          const allDmDefs = nodeAllDmViewMap.get(node.id) ?? [];
          const leafKeySet = new Set(leafDefs.map(makeViewKey));
          const parentDefs = allDmDefs.filter((d) => !leafKeySet.has(makeViewKey(d)) && d.usedFor !== "edge");
          nodeViewPriority.set(node.id, [...leafDefs, ...parentDefs]);
        }

        // Track which nodes still need a name
        const needsName = new Set(
          needsEnrich.filter((n) => n.label === n.externalId && nodeViewPriority.has(n.id)).map((n) => n.id),
        );
        // Node lookup
        const nodeById = new Map(needsEnrich.map((n) => [n.id, n]));

        // viewPriorityIndex tracks which index in each node's priority list we're at
        const viewPriorityIndex = new Map<string, number>();
        for (const nodeId of needsName) viewPriorityIndex.set(nodeId, 0);

        // Iterate rounds: each round batches nodes by their current priority view
        const maxRounds = appConfig.enrich.maxRounds;
        for (let round = 0; round < maxRounds && needsName.size > 0; round++) {
          // Group nodes by the view they should try this round
          const viewGroupMap = new Map<string, { view: ViewDefinition; nodes: GraphNode[] }>();

          for (const nodeId of needsName) {
            const idx = viewPriorityIndex.get(nodeId) ?? 0;
            const viewList = nodeViewPriority.get(nodeId);
            if (!viewList || idx >= viewList.length) {
              needsName.delete(nodeId); // exhausted all views
              continue;
            }
            const view = viewList[idx];
            const key = makeViewKey(view);
            if (!viewGroupMap.has(key)) {
              viewGroupMap.set(key, { view, nodes: [] });
            }
            viewGroupMap.get(key)!.nodes.push(nodeById.get(nodeId)!);
          }

          if (viewGroupMap.size === 0) break;

          console.log(`[enrichNodes] batch round ${round}: ${viewGroupMap.size} view group(s), ${needsName.size} nodes remaining`);

          // Execute one query per view group
          for (const [viewKey, group] of viewGroupMap) {
            const { view: singleView, nodes: groupNodes } = group;

            // Build filter: match any of the nodes in this group
            const nodeFilters = groupNodes.map((n) => ({
              and: [
                { equals: { property: ["node", "externalId"], value: n.externalId } },
                { equals: { property: ["node", "space"], value: n.space } },
              ],
            }));
            const filter = nodeFilters.length === 1 ? nodeFilters[0] : { or: nodeFilters };

            try {
              const payload = {
                with: {
                  enrichNodes: { nodes: { filter } },
                },
                select: {
                  enrichNodes: {
                    sources: [{
                      source: {
                        type: "view" as const,
                        space: singleView.space,
                        externalId: singleView.externalId,
                        version: singleView.version,
                      },
                      properties: ["*"],
                    }],
                    limit: groupNodes.length + appConfig.enrich.limitBuffer,
                  },
                },
              };

              console.log(`[enrichNodes] batch query: ${singleView.externalId}/${singleView.version} for ${groupNodes.length} node(s)`);

              const resp = await sdk.post<CdfQueryResponse>(
                `/api/v1/projects/${sdk.project}/models/instances/query`,
                { data: payload },
              );
              const parsed = parseQueryResponse(resp.data);

              // Apply enrichment to each node in the group
              for (const node of groupNodes) {
                applyEnrichment(node, parsed);
                if (node.label !== node.externalId) {
                  needsName.delete(node.id);
                  console.log(`[enrichNodes] batch query: ${node.id} → label="${node.label}"`);
                }
              }
            } catch (viewErr: unknown) {
              console.warn(`[enrichNodes] batch query: ${viewKey} FAILED for ${groupNodes.length} node(s)`, viewErr);
            }
          }

          // Advance priority index for nodes that still need a name
          for (const nodeId of needsName) {
            viewPriorityIndex.set(nodeId, (viewPriorityIndex.get(nodeId) ?? 0) + 1);
          }
        }
      } catch (err) {
        console.error("[enrichNodes] failed:", err);
      }

      return { nodes, nodeInvolvedViews: nodeAllDmViewMap };
    },
    [sdk],
  );

  return {
    searchNodes,
    expandNode,
    expandNHop,
    followDirectRelation,
    enrichNodes,
    isLoading,
    error,
  };
}
