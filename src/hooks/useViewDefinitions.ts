/**
 * Hook to fetch View definitions for a selected Data Model.
 *
 * Retrieves the full view definitions (including properties) for all views
 * in a data model, and classifies them as node-views or edge-views.
 */

import { useQuery } from "@tanstack/react-query";
import type { CogniteClient } from "@cognite/sdk";
import type { ViewDefinition, ViewReference } from "@/lib/graphTypes";
import { appConfig } from "@/lib/appConfig";

interface CdfViewResponse {
  items: CdfViewItem[];
}

interface CdfViewItem {
  space: string;
  externalId: string;
  version: string;
  name?: string;
  description?: string;
  usedFor?: "node" | "edge" | "all";
  writable?: boolean;
  implements?: ViewReference[];
  properties?: Record<string, unknown>;
  filter?: unknown;
}

async function fetchViewDefinitions(
  sdk: CogniteClient,
  viewRefs: ViewReference[],
): Promise<ViewDefinition[]> {
  if (viewRefs.length === 0) return [];

  const response = await sdk.post<CdfViewResponse>(
    `/api/v1/projects/${sdk.project}/models/views/byids`,
    {
      data: {
        items: viewRefs.map((v) => ({
          space: v.space,
          externalId: v.externalId,
          version: v.version,
        })),
        includeInheritedProperties: true,
      },
    },
  );

  return (response.data.items ?? []).map((v) => ({
    space: v.space,
    externalId: v.externalId,
    version: v.version,
    name: v.name,
    description: v.description,
    usedFor: v.usedFor,
    writable: v.writable,
    implements: v.implements,
    properties: (v.properties ?? {}) as ViewDefinition["properties"],
    filter: v.filter,
  }));
}

export function useViewDefinitions(
  sdk: CogniteClient | null,
  viewRefs: ViewReference[],
) {
  const viewKey = viewRefs
    .map((v) => `${v.space}/${v.externalId}/${v.version}`)
    .sort()
    .join(",");

  return useQuery({
    queryKey: ["cdf-view-definitions", viewKey],
    queryFn: () => {
      if (!sdk) throw new Error("SDK not available");
      return fetchViewDefinitions(sdk, viewRefs);
    },
    enabled: !!sdk && viewRefs.length > 0,
    staleTime: appConfig.cache.viewDefinitionStaleTimeMs,
  });
}

/**
 * Classify views into node-views and edge-views.
 */
export function classifyViews(views: ViewDefinition[]): {
  nodeViews: ViewDefinition[];
  edgeViews: ViewDefinition[];
} {
  const nodeViews: ViewDefinition[] = [];
  const edgeViews: ViewDefinition[] = [];

  for (const view of views) {
    if (view.usedFor === "edge") {
      edgeViews.push(view);
    } else {
      // "node" or "all" or undefined → treat as node view
      nodeViews.push(view);
    }
  }

  return { nodeViews, edgeViews };
}

/**
 * Get direct relation properties from a view definition.
 *
 * When `ownPropertiesOnly` is true (default), only properties whose
 * `container` matches the view's own `space/externalId` are returned.
 * This filters out inherited properties from parent views (e.g.
 * CogniteVisualizable's `front`/`back` when querying AgcAsset).
 *
 * Views fetched with `includeInheritedProperties: true` contain ALL
 * ancestor properties, so without this filter a single leaf view like
 * `AgcAsset/v1` would return 100+ direct relations from the entire
 * CDF core data model.
 */
export interface DirectRelationPropertyInfo {
  propertyName: string;
  displayName?: string;
  targetView?: ViewReference;
  connectionType?: string;
  /** True if the underlying direct relation targets a list. */
  isList?: boolean;
  /**
   * For reverse direct relations: the source view and property identifier
   * of the *original* direct relation that points at this node.
   * Used to build filter-based queries when `through` traversal is not
   * supported (e.g. list-type direct relations).
   */
  through?: {
    source: ViewReference;
    identifier: string;
  };
}

export function getDirectRelationProperties(
  view: ViewDefinition,
): DirectRelationPropertyInfo[] {
  const result: DirectRelationPropertyInfo[] = [];

  for (const [propName, propDef] of Object.entries(view.properties)) {
    if (propDef.type?.type === "direct") {
      result.push({
        propertyName: propName,
        displayName: propDef.name,
        targetView: propDef.source,
        connectionType: propDef.connectionType,
        isList: propDef.type?.list,
      });
    }
    if (propDef.connectionType === "multi_reverse_direct_relation") {
      result.push({
        propertyName: propName,
        displayName: propDef.name,
        targetView: propDef.source,
        connectionType: propDef.connectionType,
        isList: propDef.type?.list,
        through: propDef.through,
      });
    }
  }

  return result;
}

/**
 * Build a map from edge type externalId to human-readable name.
 *
 * Strategy:
 * 1. For each edge view with a `name`, map view.externalId → view.name
 * 2. Also inspect the view's filter for `equals` on `["edge","type"]` to find
 *    the actual CDF edge type externalId (which may differ from the view externalId).
 * 3. For direct relation properties on node views, CDF internally creates edges
 *    with type `has-{propertyName}`. Map these to the property's displayName.
 */
export function buildEdgeTypeNameMap(
  views: ViewDefinition[],
): Map<string, string> {
  const map = new Map<string, string>();

  for (const view of views) {
    if (view.usedFor === "edge") {
      // --- Edge views ---
      const displayName = view.name ?? view.externalId;

      // 1. Map by view externalId
      map.set(view.externalId, displayName);

      // 2. Also try to extract edge type from filter
      const edgeTypeIds = extractEdgeTypeFromFilter(view.filter);
      for (const etId of edgeTypeIds) {
        if (!map.has(etId)) {
          map.set(etId, displayName);
        }
      }
    } else {
      // --- Node views: extract direct relation properties ---
      // CDF stores direct relations as edges with type "has-{propertyName}"
      // (convention: lowercase, hyphenated).
      // Map these internal edge types to the property's displayName.
      for (const [propName, propDef] of Object.entries(view.properties)) {
        if (propDef.type?.type === "direct" || propDef.connectionType === "multi_reverse_direct_relation") {
          const humanName = propDef.name ?? propName;
          // Common CDF convention: "has-{propertyName}" (e.g. parent → has-parent)
          const edgeTypeId = `has-${propName}`;
          if (!map.has(edgeTypeId)) {
            map.set(edgeTypeId, humanName);
          }
          // Also map the property name directly (in case edge type matches exactly)
          if (!map.has(propName)) {
            map.set(propName, humanName);
          }
        }
      }
    }
  }
  return map;
}

/** Recursively extract edge type externalIds from a view filter. */
function extractEdgeTypeFromFilter(filter: unknown): string[] {
  if (!filter || typeof filter !== "object") return [];
  const f = filter as Record<string, unknown>;

  // Check for equals on edge type
  if (f.equals && typeof f.equals === "object") {
    const eq = f.equals as Record<string, unknown>;
    const prop = eq.property;
    const val = eq.value;
    if (
      Array.isArray(prop) &&
      prop[0] === "edge" &&
      prop[1] === "type" &&
      val &&
      typeof val === "object" &&
      "externalId" in (val as Record<string, unknown>)
    ) {
      return [(val as { externalId: string }).externalId];
    }
  }

  // Recurse into and/or
  const results: string[] = [];
  for (const key of ["and", "or"]) {
    if (Array.isArray(f[key])) {
      for (const child of f[key] as unknown[]) {
        results.push(...extractEdgeTypeFromFilter(child));
      }
    }
  }
  return results;
}

/**
 * Find the most specific view in the data model that a node belongs to.
 * A view is "more specific" if it implements (inherits from) other views.
 * Returns views from the data model whose externalId matches the node's viewTypes.
 */
export function findNodeViews(
  nodeViewTypes: string[],
  allViews: ViewDefinition[],
): ViewDefinition[] {
  // viewTypes contains values like "AgcAsset/v1" or just "AgcAsset"
  // We need to match against view.externalId
  const result: ViewDefinition[] = [];
  for (const view of allViews) {
    if (view.usedFor === "edge") continue;
    // Check if the node has this view type (match by externalId)
    const hasView = nodeViewTypes.some(
      (vt) => vt === view.externalId || vt === `${view.externalId}/${view.version}`,
    );
    if (hasView) {
      result.push(view);
    }
  }

  if (result.length === 0) return result;

  // Filter out parent views if a child view is present
  // A child view "implements" parent views. We want to keep only the most specific (leaf) views.
  const implementedByOther = new Set<string>();
  for (const view of result) {
    if (view.implements) {
      for (const parent of view.implements) {
        implementedByOther.add(`${parent.space}/${parent.externalId}/${parent.version}`);
      }
    }
  }

  return result.filter((view) => {
    const key = `${view.space}/${view.externalId}/${view.version}`;
    return !implementedByOther.has(key);
  });
}

// ---------------------------------------------------------------------------
// View Inheritance Index
// ---------------------------------------------------------------------------

export type ViewKey = string; // "space/externalId/version"

export function makeViewKey(v: { space: string; externalId: string; version: string }): ViewKey {
  return `${v.space}/${v.externalId}/${v.version}`;
}

/**
 * Pre-computed inheritance index for a Data Model's views.
 *
 * Built once when views are loaded. Allows O(1) lookups such as:
 * - "given a set of involvedViews from inspect, which leaf views does a node belong to?"
 * - "what ViewDefinition does a viewKey correspond to?"
 */
export interface ViewInheritanceIndex {
  /** All views in the data model keyed by `space/externalId/version`. */
  viewByKey: Map<ViewKey, ViewDefinition>;

  /**
   * Leaf node-views in the data model (views that no other DM view extends).
   * These are the "most specific" types and are the ones we display in the legend / assign to nodes.
   */
  leafNodeViews: ViewDefinition[];

  /**
   * For every view in the data model (including parent views), the set of
   * leaf views that directly or transitively extend it.
   *
   * Example: if `CogniteDescribable` is extended by `AgcAsset`, then
   * `parentToLeaves.get(key(CogniteDescribable))` contains `key(AgcAsset)`.
   *
   * A leaf view maps to itself: `parentToLeaves.get(key(AgcAsset))` → `[key(AgcAsset)]`.
   */
  parentToLeaves: Map<ViewKey, ViewKey[]>;

  /**
   * The set of all viewKeys in this data model (quick membership test).
   */
  dmViewKeys: Set<ViewKey>;
}

/**
 * Build the inheritance index from the full list of data-model views.
 *
 * Complexity: O(V * P) where V = number of views and P = avg parent count.
 */
export function buildViewInheritanceIndex(views: ViewDefinition[]): ViewInheritanceIndex {
  const viewByKey = new Map<ViewKey, ViewDefinition>();
  const dmViewKeys = new Set<ViewKey>();

  for (const v of views) {
    const key = makeViewKey(v);
    viewByKey.set(key, v);
    dmViewKeys.add(key);
  }

  // 1. Find leaf node-views
  //    A leaf view is a node view that is NOT listed in any other DM view's `implements`.
  const implementedByOther = new Set<ViewKey>();
  for (const v of views) {
    if (v.implements) {
      for (const parent of v.implements) {
        implementedByOther.add(makeViewKey(parent));
      }
    }
  }

  const leafNodeViews = views.filter((v) => {
    if (v.usedFor === "edge") return false;
    return !implementedByOther.has(makeViewKey(v));
  });

  // 2. Build parentToLeaves
  //    For each leaf, walk its `implements` chain upwards and register the leaf under each ancestor.
  const parentToLeaves = new Map<ViewKey, ViewKey[]>();

  // Initialize: each leaf maps to itself
  for (const leaf of leafNodeViews) {
    const leafKey = makeViewKey(leaf);
    parentToLeaves.set(leafKey, [leafKey]);
  }

  // For each leaf, recursively walk up the implements chain
  for (const leaf of leafNodeViews) {
    const leafKey = makeViewKey(leaf);
    const visited = new Set<ViewKey>([leafKey]);
    const queue: ViewKey[] = [];

    // Seed with direct parents
    if (leaf.implements) {
      for (const p of leaf.implements) {
        queue.push(makeViewKey(p));
      }
    }

    while (queue.length > 0) {
      const parentKey = queue.shift()!;
      if (visited.has(parentKey)) continue;
      visited.add(parentKey);

      // Register this leaf under the parent
      let arr = parentToLeaves.get(parentKey);
      if (!arr) {
        arr = [];
        parentToLeaves.set(parentKey, arr);
      }
      if (!arr.includes(leafKey)) {
        arr.push(leafKey);
      }

      // Continue walking up (the parent may itself implement other views)
      const parentDef = viewByKey.get(parentKey);
      if (parentDef?.implements) {
        for (const grandparent of parentDef.implements) {
          queue.push(makeViewKey(grandparent));
        }
      }
    }
  }

  console.log("[buildViewInheritanceIndex] dmViewKeys:", Array.from(dmViewKeys),
    "leafNodeViews:", leafNodeViews.map(v => makeViewKey(v)),
    "parentToLeaves entries:", parentToLeaves.size);

  return { viewByKey, leafNodeViews, parentToLeaves, dmViewKeys };
}

/**
 * Given a list of involvedViews from `instances/inspect` and a pre-built index,
 * return the set of leaf view keys (the most specific types) the node belongs to.
 *
 * Strategy:
 * 1. First, consider ONLY views that are actually in the data model (DM).
 *    Among those, find the leaf views (filter out any that are parents of other matched DM views).
 * 2. Only if no DM view was matched, fall back to checking non-DM views via parentToLeaves.
 *    This avoids the problem where a broad parent like CogniteDescribable maps to ALL leaf views.
 */
export function resolveLeafViews(
  involvedViews: ViewReference[],
  index: ViewInheritanceIndex,
): ViewKey[] {
  // Step 1: Collect only DM-member views from involvedViews
  const dmMatched: ViewKey[] = [];
  const nonDmKeys: ViewKey[] = [];

  for (const iv of involvedViews) {
    const key = makeViewKey(iv);
    if (index.dmViewKeys.has(key)) {
      dmMatched.push(key);
    } else {
      nonDmKeys.push(key);
    }
  }

  console.log("[resolveLeafViews] Step1: total involvedViews:", involvedViews.length,
    "dmMatched:", dmMatched.length, dmMatched,
    "nonDmKeys:", nonDmKeys.length);

  // Step 2: Among DM-matched views, find the leaves
  //         (filter out views that are implemented by another DM-matched view)
  if (dmMatched.length > 0) {
    const implementedByOther = new Set<ViewKey>();
    for (const key of dmMatched) {
      const def = index.viewByKey.get(key);
      if (def?.implements) {
        for (const parent of def.implements) {
          implementedByOther.add(makeViewKey(parent));
        }
      }
    }

    const leafKeys = dmMatched.filter((key) => {
      if (implementedByOther.has(key)) return false;
      const def = index.viewByKey.get(key);
      return def && def.usedFor !== "edge";
    });

    console.log("[resolveLeafViews] Step2: dmMatched:", dmMatched, "leafKeys:", leafKeys);

    if (leafKeys.length > 0) {
      return leafKeys;
    }
  }

  // Step 3: Fallback — no DM views matched directly, or all DM views were parents.
  //         Try non-DM views via parentToLeaves.
  //         To avoid broad parents (CogniteDescribable) returning all leaves,
  //         discard results that map to too many leaf views.
  const leafSet = new Set<ViewKey>();
  for (const key of nonDmKeys) {
    const leaves = index.parentToLeaves.get(key);
    if (leaves) {
      for (const lk of leaves) leafSet.add(lk);
    }
  }

  console.log("[resolveLeafViews] Step3 fallback: nonDmKeys:", nonDmKeys.length,
    "→ leafSet size:", leafSet.size, "total leafNodeViews:", index.leafNodeViews.length);

  // If fallback yields too many leaves (e.g. > half of all leaf views),
  // it's likely from a broad parent like CogniteDescribable — discard the result.
  if (leafSet.size > 0 && leafSet.size <= Math.max(3, index.leafNodeViews.length / 2)) {
    return Array.from(leafSet);
  }

  // Nothing useful found
  return [];
}
