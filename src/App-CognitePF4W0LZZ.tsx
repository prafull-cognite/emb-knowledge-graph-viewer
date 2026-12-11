import { CogniteSdkProvider, useCogniteSdk } from '@cognite/app-sdk/react';
import { lazy, Suspense, useState, useCallback, useMemo, useEffect, useRef } from 'react';

import { CommandBar } from '@/components/CommandBar';
import { GraphCanvas } from '@/components/GraphCanvas';
import { GraphSettingsPanel } from '@/components/GraphSettingsPanel';
import { PropertyPanel } from '@/components/PropertyPanel';
import { SearchResultsDialog } from '@/components/SearchResultsDialog';
import { SettingsDialog } from '@/components/SettingsDialog';
import { Sidebar } from '@/components/Sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useDataModels } from '@/hooks/useDataModels';
import { useExpansionSettings } from '@/hooks/useExpansionSettings';
import { useGraphQuery } from '@/hooks/useGraphQuery';
import { useGraphStore } from '@/hooks/useGraphStore';
import { useOriginHistory } from '@/hooks/useOriginHistory';
import { useTheme } from '@/hooks/useTheme';
import { usePageState } from '@/hooks/usePageState';
import { useOriginHandoff } from '@/hooks/useOriginHandoff';
import { GraphSettingsProvider } from '@/contexts/GraphSettingsContext';
import { useViewDefinitions ,
  getDirectRelationProperties,
  findNodeViews,
  buildEdgeTypeNameMap,
  buildViewInheritanceIndex,
} from '@/hooks/useViewDefinitions';
import { buildColourAssignment } from '@/lib/visual-encoding/colourAssignment';
import { buildEdgeAssignment } from '@/lib/visual-encoding/edgeAssignment';
import { appConfig } from '@/lib/appConfig';
import { parseInstanceId } from '@/lib/graphTypes';
import type {
  DataModelInfo,
  GraphEdge,
  GraphNode,
  InstanceId,
  OriginEntry,
  ViewDefinition,
  ViewReference,
} from '@/lib/graphTypes';

const LandingPage = lazy(async () => {
  const module = await import('@/components/landing/LandingPage');
  return { default: module.LandingPage };
});

/**
 * Extract InstanceId references from a node's direct-relation property value.
 * The property may be stored under any view key in node.properties.
 * Values can be a single {space, externalId} or an array of them.
 */
function extractDrPropertyValues(
  node: GraphNode,
  propertyName: string,
): InstanceId[] {
  const results: InstanceId[] = [];
  for (const props of Object.values(node.properties)) {
    const val = props[propertyName];
    if (!val) continue;
    const items = Array.isArray(val) ? val : [val];
    for (const item of items) {
      if (
        item &&
        typeof item === 'object' &&
        'space' in item &&
        'externalId' in item
      ) {
        results.push({ space: item.space as string, externalId: item.externalId as string });
      }
    }
  }
  return results;
}

function AppContent({
  initialOrigin = null,
  onReturnToLanding,
  onHandoffComplete,
}: {
  initialOrigin?: Omit<OriginEntry, 'timestamp'> | null;
  onReturnToLanding?: () => void;
  onHandoffComplete?: () => void;
}) {
  const sdk = useCogniteSdk();
  const { theme, resolvedTheme, setTheme } = useTheme();

  // ----- Panel visibility -----
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isPropertyPanelOpen, setIsPropertyPanelOpen] = useState(true);

  // ----- Data Model & View selection -----
  const [selectedModel, setSelectedModel] = useState<DataModelInfo | null>(
    null,
  );
  const [selectedView, setSelectedView] = useState<ViewDefinition | null>(null);

  const { data: dataModels = [], isLoading: isLoadingModels } = useDataModels(sdk);

  const viewRefs: ViewReference[] = useMemo(
    () => selectedModel?.views ?? [],
    [selectedModel],
  );

  const { data: views = [], isLoading: isLoadingViews } = useViewDefinitions(
    sdk,
    viewRefs,
  );

  // ----- Graph state -----
  const graphStore = useGraphStore();
  const graphQuery = useGraphQuery(sdk);
  const originHistory = useOriginHistory();
  const expansionSettings = useExpansionSettings();
  const deferredOriginRef = useRef<OriginEntry | null>(null);

  // Settings dialog
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isGraphSettingsOpen, setIsGraphSettingsOpen] = useState(false);

  // Edge type externalId → human-readable name (e.g., "has-parent" → "Parent")
  const edgeTypeNameMap = useMemo(() => buildEdgeTypeNameMap(views), [views]);

  // Pre-built view inheritance index for fast leaf-view resolution
  const viewIndex = useMemo(() => buildViewInheritanceIndex(views), [views]);

  // Locked colour assignment for the selected model (spec 003, FR-003)
  const colourAssignment = useMemo(
    () => (views.length > 0 ? buildColourAssignment(views) : null),
    [views],
  );
  // Locked edge-type assignment for the selected model (spec 003, FR-015)
  const edgeAssignment = useMemo(
    () => (views.length > 0 ? buildEdgeAssignment(views) : null),
    [views],
  );
  // Legend-hovered edge type: transient hover state, local-only (AGENTS.md §2)
  const [hoveredEdgeTypeKey, setHoveredEdgeTypeKey] = useState<string | null>(null);
  const selectableViews = useMemo(
    () =>
      viewIndex.leafNodeViews.filter(
        (view) =>
          !view.externalId.startsWith('Cognite') &&
          !view.space.toLowerCase().includes('cdf_cdm'),
      ),
    [viewIndex],
  );

  // When edgeTypeNameMap updates (views loaded), re-resolve labels on existing edges
  useEffect(() => {
    if (edgeTypeNameMap.size === 0) return;
    graphStore.resolveEdgeLabels(edgeTypeNameMap);
  }, [edgeTypeNameMap, graphStore]);

  // ----- Search results dialog -----
  const [searchResults, setSearchResults] = useState<GraphNode[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchDialogOpen, setIsSearchDialogOpen] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  // ----- Legend visibility filters -----
  const [hiddenNodeTypes, setHiddenNodeTypes] = useState<Set<string>>(new Set());
  const [hiddenRelationTypes, setHiddenRelationTypes] = useState<Set<string>>(new Set());

  const handleToggleNodeType = useCallback((viewType: string) => {
    setHiddenNodeTypes((prev) => {
      const next = new Set(prev);
      if (next.has(viewType)) {
        next.delete(viewType);
      } else {
        next.add(viewType);
      }
      return next;
    });
  }, []);

  const handleToggleRelationType = useCallback((relationKey: string) => {
    setHiddenRelationTypes((prev) => {
      const next = new Set(prev);
      if (next.has(relationKey)) {
        next.delete(relationKey);
      } else {
        next.add(relationKey);
      }
      return next;
    });
  }, []);

  /** Build origin entry with current data model / view context. */
  const buildOriginEntry = useCallback(
    (node: { id: string; space: string; externalId: string; label: string; viewTypes?: string[] }) => ({
      id: node.id,
      space: node.space,
      externalId: node.externalId,
      label: node.label,
      viewTypes: node.viewTypes ?? [],
      dataModel: selectedModel
        ? { space: selectedModel.space, externalId: selectedModel.externalId, version: selectedModel.version, name: selectedModel.name }
        : undefined,
      searchView: selectedView
        ? { space: selectedView.space, externalId: selectedView.externalId, version: selectedView.version, name: selectedView.name }
        : undefined,
    }),
    [selectedModel, selectedView],
  );

  // ----- Handlers -----
  const handleSelectModel = useCallback(
    (model: DataModelInfo) => {
      setSelectedModel(model);
      setSelectedView(null);
      graphStore.clearGraph();
      setHiddenNodeTypes(new Set());
      setHiddenRelationTypes(new Set());
    },
    [graphStore],
  );

  const handleSelectView = useCallback((view: ViewDefinition) => {
    setSelectedView(view);
  }, []);

  const handleSearch = useCallback(
    async (query: string) => {
      if (!selectedView) return;

      try {
        const result = await graphQuery.searchNodes({
          view: {
            space: selectedView.space,
            externalId: selectedView.externalId,
            version: selectedView.version,
          },
          query: query.trim() || undefined,
          limit: appConfig.search.resultLimit,
        });
        // Store results and open the selection dialog
        setSearchResults(result.nodes);
        setSearchQuery(query.trim());
        setIsSearchDialogOpen(true);
      } catch {
        // Error is captured in graphQuery.error
      }
    },
    [selectedView, graphQuery],
  );

  /** Resolve edge labels using the edge type name map (e.g., "has-parent" → "Parent"). */
  const resolveEdgeLabels = useCallback(
    (edges: GraphEdge[]) => {
      if (edges.length > 0) {
        console.log('[resolveEdgeLabels] edgeTypeNameMap size:', edgeTypeNameMap.size,
          'entries:', Array.from(edgeTypeNameMap.entries()));
      }
      for (const edge of edges) {
        if (edge.edgeType && edgeTypeNameMap.size > 0) {
          const displayName = edgeTypeNameMap.get(edge.edgeType.externalId);
          console.log('[resolveEdgeLabels] edge', edge.id,
            'type:', edge.edgeType.externalId,
            'lookup:', displayName ?? '(not found)');
          if (displayName) {
            edge.label = displayName;
          }
        }
      }
    },
    [edgeTypeNameMap],
  );

  const handleExpandNode = useCallback(
    async (
      nodeId: string,
      direction: 'outwards' | 'inwards' = 'outwards',
    ) => {
      const inst = parseInstanceId(nodeId);
      const startNodes: InstanceId[] = [inst];

      try {
        const result = await graphQuery.expandNode({
          startNodes,
          direction,
        });
        resolveEdgeLabels(result.edges);
        graphStore.addData(result.nodes, result.edges);

        // Enrich new nodes with viewTypes and name
        const enrichResult = await graphQuery.enrichNodes(result.nodes, views, viewIndex);
        graphStore.addNodes(enrichResult.nodes);

        graphStore.markExpanded(nodeId);
      } catch {
        // Error is captured in graphQuery.error
      }
    },
    [graphQuery, graphStore, resolveEdgeLabels, views, viewIndex],
  );

  /**
   * Expand both directions (edges) AND follow all direct/reverse direct
   * relations for the node's view types.
   */
  const handleExpandBothDirections = useCallback(
    async (nodeId: string) => {
      const inst = parseInstanceId(nodeId);
      const startNodes: InstanceId[] = [inst];

      try {
        // Collect all new nodes across expansion phases for batch enrichment
        const allNewNodes: GraphNode[] = [];

        // 1. Outwards edges
        const outResult = await graphQuery.expandNode({
          startNodes,
          direction: 'outwards',
        });
        resolveEdgeLabels(outResult.edges);
        graphStore.addData(outResult.nodes, outResult.edges);
        allNewNodes.push(...outResult.nodes);

        // 2. Inwards edges
        const inResult = await graphQuery.expandNode({
          startNodes,
          direction: 'inwards',
        });
        resolveEdgeLabels(inResult.edges);
        graphStore.addData(inResult.nodes, inResult.edges);
        allNewNodes.push(...inResult.nodes);

        // 3. Enrich all new nodes AND the origin node.
        //    The origin node may not have viewTypes set yet (e.g. from search),
        //    and edge expansion may return zero new nodes (e.g. TimeSeries with
        //    no edges). We must ensure the origin has viewTypes before Step 4.
        //
        //    IMPORTANT: graphStore.addNodes uses React setState which is async,
        //    so graphStore.nodes.get() won't reflect the update immediately.
        //    We keep a direct reference to the enriched origin node for Step 4.
        let enrichedOriginNode: GraphNode | undefined;
        {
          // Get the origin node object directly (not from React state)
          const originNode = graphStore.nodes.get(nodeId) ?? {
            id: nodeId, space: inst.space, externalId: inst.externalId,
            label: inst.externalId, viewTypes: [] as string[], properties: {},
          };
          const nodesToEnrich = [...allNewNodes, originNode];
          if (nodesToEnrich.length > 0 && views.length > 0) {
            const enrichResult = await graphQuery.enrichNodes(nodesToEnrich, views, viewIndex);
            graphStore.addNodes(enrichResult.nodes);
            // Find the enriched origin node from the result
            enrichedOriginNode = enrichResult.nodes.find((n) => n.id === nodeId) ?? originNode;
          } else {
            enrichedOriginNode = originNode;
          }
        }

        // 4. Follow direct relations of the origin node.
        //    Use the enriched origin node directly (not from graphStore which
        //    may not have updated yet due to async React setState).
        const originNodeViews = enrichedOriginNode
          ? findNodeViews(enrichedOriginNode.viewTypes, views)
          : [];

        const drNodes: GraphNode[] = [];
        console.log('[Step4] originNodeViews:', originNodeViews.map((v) => `${v.externalId}/${v.version}`));
        if (originNodeViews.length > 0) {
          const seen = new Set<string>();

          for (const view of originNodeViews) {
            const rels = getDirectRelationProperties(view);
            console.log(`[Step4] view=${view.externalId} rels:`, rels.map((r) => `${r.propertyName}(${r.connectionType ?? 'fwd'}, list=${r.isList})`));
            for (const rel of rels) {
              const key = `${rel.propertyName}:${rel.connectionType ?? ''}`;
              if (seen.has(key)) continue;
              seen.add(key);

              // Skip excluded relations (user-configurable)
              if (expansionSettings.excludedRelations.has(rel.propertyName)) {
                console.log(`[Step4] SKIP excluded: ${rel.propertyName}`);
                continue;
              }

              // For forward DR that is known to be list-type, use property
              // values directly. Otherwise let followDirectRelation try
              // `through` first (with fallback inside for reverse DR).
              let listTargetIds: InstanceId[] | undefined;
              if (rel.isList && !rel.connectionType && enrichedOriginNode) {
                const refs = extractDrPropertyValues(enrichedOriginNode, rel.propertyName);
                if (refs.length > 0) {
                  listTargetIds = refs;
                }
                // If no values found, still try `through` — it may work for non-list
              }

              try {
                let relResult = await graphQuery.followDirectRelation(
                  startNodes,
                  {
                    space: view.space,
                    externalId: view.externalId,
                    version: view.version,
                  },
                  rel.propertyName,
                  rel.targetView,
                  rel.displayName,
                  rel.connectionType,
                  rel.through,
                  listTargetIds,
                );

                // Fallback for forward DR: if `through` returned 0 nodes
                // and we haven't tried property-value-based fetch yet,
                // try extracting target IDs from the origin node's property.
                if (
                  relResult.nodes.length <= 1 &&
                  relResult.edges.length === 0 &&
                  !listTargetIds &&
                  !rel.connectionType &&
                  enrichedOriginNode
                ) {
                  const refs = extractDrPropertyValues(enrichedOriginNode, rel.propertyName);
                  if (refs.length > 0) {
                    relResult = await graphQuery.followDirectRelation(
                      startNodes,
                      {
                        space: view.space,
                        externalId: view.externalId,
                        version: view.version,
                      },
                      rel.propertyName,
                      rel.targetView,
                      rel.displayName,
                      rel.connectionType,
                      rel.through,
                      refs,
                    );
                  }
                }

                graphStore.addData(relResult.nodes, relResult.edges);
                drNodes.push(...relResult.nodes);
              } catch (err) {
                // Fallback for forward DR that failed with `through`
                if (!rel.connectionType && enrichedOriginNode && !listTargetIds) {
                  const refs = extractDrPropertyValues(enrichedOriginNode, rel.propertyName);
                  if (refs.length > 0) {
                    try {
                      const fallbackResult = await graphQuery.followDirectRelation(
                        startNodes,
                        {
                          space: view.space,
                          externalId: view.externalId,
                          version: view.version,
                        },
                        rel.propertyName,
                        rel.targetView,
                        rel.displayName,
                        rel.connectionType,
                        rel.through,
                        refs,
                      );
                      graphStore.addData(fallbackResult.nodes, fallbackResult.edges);
                      drNodes.push(...fallbackResult.nodes);
                    } catch (fallbackErr) {
                      console.warn(`[Step4] ${rel.propertyName} fallback FAILED:`, fallbackErr);
                    }
                  }
                } else {
                  console.warn(`[Step4] ${rel.propertyName} FAILED:`, err);
                }
              }
            }
          }
        }

        // 5. Enrich direct-relation target nodes
        //    When inspectAndEnrich is ON, reset viewTypes so enrichNodes
        //    performs inspect to resolve the actual DM leaf view and
        //    fetches properties (name) using that view.
        //    Deduplicate drNodes first (same node may appear from multiple relations).
        if (drNodes.length > 0 && views.length > 0) {
          const startIdSet = new Set(startNodes.map((n) => `${n.space}:${n.externalId}`));
          const uniqueDrNodes = new Map<string, GraphNode>();
          for (const node of drNodes) {
            if (!startIdSet.has(node.id) && !uniqueDrNodes.has(node.id)) {
              uniqueDrNodes.set(node.id, node);
            }
          }
          const targetNodes = Array.from(uniqueDrNodes.values());

          if (expansionSettings.inspectAndEnrich) {
            for (const node of targetNodes) {
              node.viewTypes = [];
              node.label = node.externalId;
            }
          }
          if (targetNodes.length > 0) {
            const enrichedDr = await graphQuery.enrichNodes(targetNodes, views, viewIndex);
            graphStore.addNodes(enrichedDr.nodes);
          }
        }

        graphStore.markExpanded(nodeId);
      } catch {
        // Error is captured in graphQuery.error
      }
    },
    [graphQuery, graphStore, views, viewIndex, resolveEdgeLabels, expansionSettings.excludedRelations, expansionSettings.inspectAndEnrich],
  );

  /**
   * Handle confirmed selection from the search results dialog.
   * Clears the existing graph and sets the selected node as the new origin.
   */
  const handleSearchConfirm = useCallback(
    async (selectedNodes: GraphNode[]) => {
      if (selectedNodes.length === 0) return;

      setIsConfirming(true);

      try {
        const node = selectedNodes[0];

        // Clear existing graph before setting new origin
        graphStore.clearGraph();

        // Add the origin node
        graphStore.addNodes([node]);

        // Close the dialog
        setIsSearchDialogOpen(false);

        // Enrich the origin node to get name before expand
        if (views.length > 0 && node.label === node.externalId) {
          const enrichResult = await graphQuery.enrichNodes([node], views, viewIndex);
          graphStore.addNodes(enrichResult.nodes);
        }
        originHistory.addOrigin(buildOriginEntry(
          graphStore.nodes.get(node.id) ?? node,
        ));
        await handleExpandBothDirections(node.id);
      } finally {
        setIsConfirming(false);
      }
    },
    [graphStore, graphQuery, views, viewIndex, originHistory, handleExpandBothDirections, buildOriginEntry],
  );

  const handleFollowDirectRelation = useCallback(
    async (
      nodeId: string,
      sourceView: ViewReference,
      propertyIdentifier: string,
      targetView?: ViewReference,
      displayName?: string,
      connectionType?: string,
      through?: { source: ViewReference; identifier: string },
    ) => {
      const inst = parseInstanceId(nodeId);

      try {
        const result = await graphQuery.followDirectRelation(
          [inst],
          sourceView,
          propertyIdentifier,
          targetView,
          displayName,
          connectionType,
          through,
        );
        graphStore.addData(result.nodes, result.edges);

        // Enrich new nodes with viewTypes and name
        if (result.nodes.length > 0 && views.length > 0) {
          if (expansionSettings.inspectAndEnrich) {
            const originId = `${inst.space}:${inst.externalId}`;
            for (const node of result.nodes) {
              if (node.id !== originId) {
                node.viewTypes = [];
                node.label = node.externalId;
              }
            }
          }
          const enrichResult = await graphQuery.enrichNodes(result.nodes, views, viewIndex);
          graphStore.addNodes(enrichResult.nodes);
        }
      } catch {
        // Error is captured in graphQuery.error
      }
    },
    [graphQuery, graphStore, views, viewIndex, expansionSettings.inspectAndEnrich],
  );

  const handleSelectElement = useCallback(
    (id: string | null, type: 'node' | 'edge' | null) => {
      graphStore.selectElement(id, type);
    },
    [graphStore],
  );

  const handleRemoveNode = useCallback(
    (nodeId: string) => {
      graphStore.removeNodes([nodeId]);
    },
    [graphStore],
  );

  const handleExpandNHop = useCallback(
    async (params: {
      nodeId: string;
      hops: number;
      direction: 'outwards' | 'inwards';
      edgeType?: { space: string; externalId: string };
    }) => {
      const inst = parseInstanceId(params.nodeId);
      try {
        const result = await graphQuery.expandNHop({
          startNodes: [inst],
          direction: params.direction,
          hops: params.hops,
          edgeType: params.edgeType,
        });
        resolveEdgeLabels(result.edges);
        graphStore.addData(result.nodes, result.edges);

        // Enrich new nodes with viewTypes and name
        if (result.nodes.length > 0 && views.length > 0) {
          const enrichResult = await graphQuery.enrichNodes(result.nodes, views, viewIndex);
          graphStore.addNodes(enrichResult.nodes);
        }

        graphStore.markExpanded(params.nodeId);
      } catch {
        // Error is captured in graphQuery.error
      }
    },
    [graphQuery, graphStore, resolveEdgeLabels, views, viewIndex],
  );

  /**
   * Set a node as the origin: clear graph, keep only that node,
   * add to origin history, and auto-expand.
   */
  const handleSetOrigin = useCallback(
    async (nodeId: string) => {
      const node = graphStore.nodes.get(nodeId);
      if (!node) return;

      originHistory.addOrigin(buildOriginEntry(node));

      graphStore.clearGraph();
      graphStore.addNodes([node]);

      if (views.length > 0) {
        const stored = graphStore.nodes.get(nodeId) ?? node;
        const enrichResult = await graphQuery.enrichNodes([stored], views, viewIndex);
        graphStore.addNodes(enrichResult.nodes);
      }

      await handleExpandBothDirections(nodeId);
    },
    [
      graphStore,
      originHistory,
      handleExpandBothDirections,
      buildOriginEntry,
      graphQuery,
      views,
      viewIndex,
    ],
  );

  /**
   * Select an origin from history: restore data model & view selection,
   * clear graph, re-add that node, and auto-expand.
   */
  const handleSelectOrigin = useCallback(
    async (entry: OriginEntry) => {
      if (entry.dataModel) {
        const matchingModel = dataModels.find(
          (m) =>
            m.space === entry.dataModel!.space &&
            m.externalId === entry.dataModel!.externalId &&
            m.version === entry.dataModel!.version,
        );
        if (matchingModel && matchingModel !== selectedModel) {
          deferredOriginRef.current = entry;
          setSelectedModel(matchingModel);
          return;
        }
      }

      if (isLoadingViews || views.length === 0) {
        deferredOriginRef.current = entry;
        return;
      }

      deferredOriginRef.current = null;

      if (entry.searchView && views.length > 0) {
        const matchingView = views.find(
          (v) =>
            v.space === entry.searchView!.space &&
            v.externalId === entry.searchView!.externalId &&
            v.version === entry.searchView!.version,
        );
        if (matchingView) {
          setSelectedView(matchingView);
        }
      }

      graphStore.clearGraph();

      const node = {
        id: entry.id,
        space: entry.space,
        externalId: entry.externalId,
        label: entry.label,
        viewTypes: entry.viewTypes ?? [],
        properties: {},
      };
      graphStore.addNodes([node]);

      if (views.length > 0) {
        const stored = graphStore.nodes.get(entry.id) ?? node;
        const enrichResult = await graphQuery.enrichNodes([stored], views, viewIndex);
        graphStore.addNodes(enrichResult.nodes);
      }

      await handleExpandBothDirections(entry.id);
    },
    [
      graphStore,
      graphQuery,
      handleExpandBothDirections,
      dataModels,
      selectedModel,
      views,
      viewIndex,
      isLoadingViews,
    ],
  );

  useEffect(() => {
    const entry = deferredOriginRef.current;
    if (!entry) {
      return;
    }
    void handleSelectOrigin(entry);
  }, [handleSelectOrigin, isLoadingViews, views, selectedModel]);

  const applyLandingHandoff = useCallback(
    async (entry: OriginEntry) => {
      originHistory.addOrigin(entry);
      await handleSelectOrigin(entry);
    },
    [handleSelectOrigin, originHistory],
  );

  useOriginHandoff({
    initialOrigin,
    dataModels,
    views,
    isLoadingViews,
    selectedModel,
    onRestoreModel: handleSelectModel,
    onApplyOrigin: applyLandingHandoff,
    onHandoffComplete,
  });

  // ----- Derived state -----
  const nodesArray = useMemo(
    () => Array.from(graphStore.nodes.values()),
    [graphStore.nodes],
  );
  const allEdgesArray = useMemo(
    () => Array.from(graphStore.edges.values()),
    [graphStore.edges],
  );

  // Filtered edges: hide edges whose relation type is hidden
  const filteredEdges = useMemo(() => {
    if (hiddenRelationTypes.size === 0) return allEdgesArray;
    return allEdgesArray.filter((edge) => {
      const isDirect = edge.relationType === 'directRelation';
      const key = isDirect
        ? `dr:${edge.label}`
        : edge.edgeType
          ? `${edge.edgeType.space}/${edge.edgeType.externalId}`
          : edge.label;
      return !hiddenRelationTypes.has(key);
    });
  }, [allEdgesArray, hiddenRelationTypes]);

  const clearLegendFilters = useCallback(() => {
    setHiddenNodeTypes(new Set());
    setHiddenRelationTypes(new Set());
  }, []);

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-full min-h-0 w-full flex-col bg-background">
        {/* Top Command Bar */}
        <CommandBar
          dataModels={dataModels}
          selectedModel={selectedModel}
          onSelectModel={handleSelectModel}
          isLoadingModels={isLoadingModels}
          views={selectableViews}
          selectedView={selectedView}
          onSelectView={handleSelectView}
          isLoadingViews={isLoadingViews}
          onSearch={handleSearch}
          isSearching={graphQuery.isLoading}
          nodeCount={graphStore.nodes.size}
          edgeCount={
            allEdgesArray.filter((e) => e.relationType !== 'directRelation').length
          }
          directRelationCount={
            allEdgesArray.filter((e) => e.relationType === 'directRelation').length
          }
          onClearGraph={graphStore.clearGraph}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((p) => !p)}
          isPropertyPanelOpen={isPropertyPanelOpen}
          onTogglePropertyPanel={() => setIsPropertyPanelOpen((p) => !p)}
          theme={theme}
          onSetTheme={setTheme}
          originHistory={originHistory.origins}
          onSelectOrigin={handleSelectOrigin}
          onClearOriginHistory={originHistory.clearHistory}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenGraphSettings={() => setIsGraphSettingsOpen((p) => !p)}
          isGraphSettingsOpen={isGraphSettingsOpen}
          onNavigateToLanding={onReturnToLanding}
        />

        {/* Main area: full-bleed graph with floating panels */}
        <main className="relative min-h-0 flex-1 overflow-hidden">
          {/* Graph canvas (fills entire area) */}
          <GraphCanvas
            nodes={nodesArray}
            edges={filteredEdges}
            connectivityEdges={allEdgesArray}
            hiddenNodeTypes={hiddenNodeTypes}
            selectedElementId={graphStore.selectedElementId}
            onSelectElement={handleSelectElement}
            onExpandNode={handleExpandBothDirections}
            onRemoveNode={handleRemoveNode}
            onSetOrigin={handleSetOrigin}
            isLoading={graphQuery.isLoading}
            error={graphQuery.error}
            isDark={resolvedTheme === 'dark'}
            isPropertyPanelOpen={isPropertyPanelOpen}
            originNodeId={originHistory.origins[0]?.id ?? null}
            onClearLegendFilters={clearLegendFilters}
            colourAssignment={colourAssignment}
            edgeAssignment={edgeAssignment}
            hoveredEdgeTypeKey={hoveredEdgeTypeKey}
          />

          <GraphSettingsPanel
            isOpen={isGraphSettingsOpen}
            onClose={() => setIsGraphSettingsOpen(false)}
          />

          {/* Floating left legend panel */}
          <Sidebar
            isOpen={isSidebarOpen}
            nodes={nodesArray}
            edges={allEdgesArray}
            hiddenNodeTypes={hiddenNodeTypes}
            hiddenRelationTypes={hiddenRelationTypes}
            onToggleNodeType={handleToggleNodeType}
            onToggleRelationType={handleToggleRelationType}
            colourAssignment={colourAssignment}
            edgeAssignment={edgeAssignment}
            onHoverRelationType={setHoveredEdgeTypeKey}
          />

          {/* Floating right property panel */}
          <PropertyPanel
            isOpen={isPropertyPanelOpen}
            selectedNode={graphStore.getSelectedNode()}
            selectedEdge={graphStore.getSelectedEdge()}
            views={views}
            onExpandNode={handleExpandNode}
            onExpandNHop={handleExpandNHop}
            onFollowDirectRelation={handleFollowDirectRelation}
            isLoading={graphQuery.isLoading}
            colourAssignment={colourAssignment}
          />
        </main>

        {/* Search results selection dialog */}
        <SearchResultsDialog
          open={isSearchDialogOpen}
          onOpenChange={setIsSearchDialogOpen}
          results={searchResults}
          query={searchQuery}
          onConfirm={handleSearchConfirm}
          isLoading={isConfirming}
          colourAssignment={colourAssignment}
        />

        {/* Settings dialog for direct relation expansion */}
        <SettingsDialog
          open={isSettingsOpen}
          onOpenChange={setIsSettingsOpen}
          excludedCsv={expansionSettings.excludedCsv}
          onSetExcludedCsv={expansionSettings.setExcludedCsv}
          onResetDefaults={expansionSettings.resetToDefaults}
          inspectAndEnrich={expansionSettings.inspectAndEnrich}
          onSetInspectAndEnrich={expansionSettings.setInspectAndEnrich}
        />
      </div>
    </TooltipProvider>
  );
}

function SdkErrorScreen() {
  const isStandalone =
    typeof window !== 'undefined' && window.self === window.top;

  return (
    <div className="flex h-screen items-center justify-center bg-background px-6">
      <div className="max-w-md text-center">
        <h1 className="mb-2 text-xl font-bold text-destructive">SDK Error</h1>
        <p className="text-sm text-foreground/60">
          Failed to initialize the Cognite SDK.
        </p>
        {isStandalone && (
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-left text-xs text-foreground/60">
            <p className="mb-2 font-medium text-foreground">
              This app must run inside Fusion — not at localhost directly.
            </p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                Run <code className="rounded bg-muted-background px-1">pnpm start</code> in{' '}
                <code className="rounded bg-muted-background px-1">flows-knowledge-graph-viewer</code>
              </li>
              <li>
                Open the <strong>Fusion:</strong> URL printed in the terminal (not
                https://localhost:3001)
              </li>
              <li>That URL loads your local dev server inside Fusion with auth</li>
            </ol>
            <p className="mt-2 text-[11px] text-foreground/60/80">
              No deploy or version bump is needed for local testing.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function AppShell() {
  const { state, setPageState } = usePageState(null, undefined);
  const [landingLoadMode, setLandingLoadMode] = useState<'fresh' | 'returned'>('fresh');
  const [pendingOrigin, setPendingOrigin] = useState<Omit<OriginEntry, 'timestamp'> | null>(null);

  const openExplorer = useCallback(
    (origin: Omit<OriginEntry, 'timestamp'>) => {
      setPendingOrigin(origin);
      setLandingLoadMode('returned');
      setPageState({
        ...state,
        page: 'explorer',
        filterModel: null,
        filterView: null,
        selectedNodeId: null,
      });
    },
    [setPageState, state],
  );

  const openBareExplorer = useCallback(() => {
    setPendingOrigin(null);
    setLandingLoadMode('returned');
    setPageState({ ...state, page: 'explorer' });
  }, [setPageState, state]);

  const returnToLanding = useCallback(() => {
    setPendingOrigin(null);
    setPageState({ ...state, page: 'landing' });
  }, [setPageState, state]);

  if (state.page === 'landing') {
    return (
      <Suspense
        fallback={
          <div className="flex h-screen items-center justify-center bg-background text-sm text-foreground/60">
            Loading overview...
          </div>
        }
      >
        <LandingPage
          onOpenExplorer={openExplorer}
          onOpenBareExplorer={openBareExplorer}
          restoreGraph={landingLoadMode === 'returned'}
          pageState={{
            filterModel: state.filterModel,
            filterView: state.filterView,
            showIsolatedNodes: state.showIsolatedNodes,
            landingLayoutSpacing: state.landingLayoutSpacing,
          }}
          onPageStateChange={(patch) => setPageState({ ...state, ...patch })}
        />
      </Suspense>
    );
  }

  return (
    <AppContent
      initialOrigin={pendingOrigin}
      onReturnToLanding={returnToLanding}
      onHandoffComplete={() => setPendingOrigin(null)}
    />
  );
}

function App() {
  return (
    <CogniteSdkProvider
      loadingFallback={
        <div className="flex h-screen items-center justify-center bg-background">
          <div className="text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-primary-background border-t-transparent" />
            <h2 className="text-sm font-medium text-foreground/60">
              Initializing...
            </h2>
          </div>
        </div>
      }
      errorFallback={<SdkErrorScreen />}
    >
      <GraphSettingsProvider>
        <AppShell />
      </GraphSettingsProvider>
    </CogniteSdkProvider>
  );
}

export default App;
export { AppContent };
