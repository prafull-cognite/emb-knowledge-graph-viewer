import { useCogniteSdk } from '@cognite/app-sdk/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ProjectGraphProvider, useProjectGraphStorage } from '@/contexts/ProjectGraphContext';
import { useDataModels } from '@/hooks/useDataModels';
import { landingNodeToOriginEntry } from '@/hooks/useOriginHandoff';
import { useLandingViewModel } from '@/hooks/useLandingViewModel';
import {
  ProjectGraphViewModelProvider,
  useProjectGraphViewModel,
} from '@/hooks/useProjectGraphViewModel';
import type { AppPageState } from '@/hooks/usePageState';
import { appConfig } from '@/lib/appConfig';
import { deriveOverviewDisplayState } from '@/lib/landing/overviewState';
import { dataModelInfoKey } from '@/lib/landing/overviewDataModelFilter';
import { nodeIsVisibleInOverview } from '@/lib/landing/graphFilter';
import { getNodeDescription } from '@/lib/landing/nodeDetails';
import type { GraphNode, OriginEntry, ViewDefinition } from '@/lib/graphTypes';
import { buildColourAssignment } from '@/lib/visual-encoding/colourAssignment';

import { GraphFilterSidebar } from './GraphFilterSidebar';
import { LandingOverlay } from './LandingOverlay';
import { LandingSpacingControls } from './LandingSpacingControls';
import { LoadProgress } from './LoadProgress';
import { NodeSelectionCard } from './NodeSelectionCard';
import { OverviewStatus } from './OverviewStatus';
import { ProjectGraph3D } from './ProjectGraph3D';
import { WebGLFallback } from './WebGLFallback';

export function LandingPage({
  onOpenExplorer,
  onOpenBareExplorer,
  restoreGraph = false,
  pageState,
  onPageStateChange,
}: {
  onOpenExplorer: (origin: Omit<OriginEntry, 'timestamp'>) => void;
  onOpenBareExplorer: () => void;
  restoreGraph?: boolean;
  pageState: Pick<
    AppPageState,
    'filterModel' | 'filterView' | 'showIsolatedNodes' | 'landingLayoutSpacing'
  >;
  onPageStateChange: (
    patch: Partial<
      Pick<AppPageState, 'filterModel' | 'filterView' | 'showIsolatedNodes' | 'landingLayoutSpacing'>
    >,
  ) => void;
}) {
  return (
    <ProjectGraphProvider>
      <ProjectGraphViewModelProvider>
        <LandingPageContent
          onOpenExplorer={onOpenExplorer}
          onOpenBareExplorer={onOpenBareExplorer}
          restoreGraph={restoreGraph}
          pageState={pageState}
          onPageStateChange={onPageStateChange}
        />
      </ProjectGraphViewModelProvider>
    </ProjectGraphProvider>
  );
}

function LandingPageContent({
  onOpenExplorer,
  onOpenBareExplorer,
  restoreGraph,
  pageState,
  onPageStateChange,
}: {
  onOpenExplorer: (origin: Omit<OriginEntry, 'timestamp'>) => void;
  onOpenBareExplorer: () => void;
  restoreGraph: boolean;
  pageState: Pick<
    AppPageState,
    'filterModel' | 'filterView' | 'showIsolatedNodes' | 'landingLayoutSpacing'
  >;
  onPageStateChange: (
    patch: Partial<
      Pick<AppPageState, 'filterModel' | 'filterView' | 'showIsolatedNodes' | 'landingLayoutSpacing'>
    >,
  ) => void;
}) {
  const [webglLost, setWebglLost] = useState(false);
  const [selectedModelKeys, setSelectedModelKeys] = useState<string[]>([]);
  const sdk = useCogniteSdk();
  const { data: dataModels = [], isLoading: isLoadingModels } = useDataModels(sdk);
  const graph = useProjectGraphViewModel();
  const { snapshot, setSelectedNodeId } = useProjectGraphStorage();
  const skipLoadForRestore = useRef(restoreGraph && snapshot.nodes.length > 0);

  const maxNodes = appConfig.landing.maxNodes;
  const atNodeCap = maxNodes !== null && graph.nodeCount >= maxNodes;

  const selectedModels = useMemo(
    () => dataModels.filter((model) => selectedModelKeys.includes(dataModelInfoKey(model))),
    [dataModels, selectedModelKeys],
  );

  useEffect(() => {
    if (isLoadingModels) {
      return;
    }
    if (skipLoadForRestore.current) {
      skipLoadForRestore.current = false;
      return;
    }
    graph.loadModels(selectedModels);
  }, [selectedModels, isLoadingModels, graph.loadModels]);

  const landing = useLandingViewModel({
    nodeCount: graph.nodeCount,
    isLoading: graph.isLoading,
    onNavigateExplorer: onOpenBareExplorer,
  });

  const handleToggleModel = useCallback(
    (modelKey: string) => {
      setSelectedModelKeys((current) => {
        if (current.includes(modelKey)) {
          return current.filter((key) => key !== modelKey);
        }
        if (maxNodes !== null && graph.nodeCount >= maxNodes) {
          return current;
        }
        return [...current, modelKey];
      });
    },
    [graph.nodeCount, maxNodes],
  );

  const selectedModel = dataModels.find(
    (model) =>
      `${model.space}/${model.externalId}/${model.version}` === pageState.filterModel,
  );
  const filterViews = selectedModel
    ? selectedModel.views.map((view) => ({
        space: view.space,
        externalId: view.externalId,
        version: view.version,
        properties: {},
        implements: [],
        usedFor: 'node' as const,
      }))
    : [];

  // One locked assignment over every model's view refs (spec 003). Derived
  // data only — recomputed from dataModels, never retained with graph state.
  const colourAssignment = useMemo(() => {
    const pseudoViews: ViewDefinition[] = dataModels.flatMap((model) =>
      model.views.map((view) => ({
        space: view.space,
        externalId: view.externalId,
        version: view.version,
        properties: {},
        implements: [],
        usedFor: 'node' as const,
      })),
    );
    return pseudoViews.length > 0 ? buildColourAssignment(pseudoViews) : null;
  }, [dataModels]);

  const selectedNode = snapshot.nodes.find((node) => node.id === snapshot.selectedNodeId);

  const buildHandoffEntry = (node: GraphNode) =>
    landingNodeToOriginEntry(node, dataModels, {
      preferModelKey: pageState.filterModel,
      preferViewKey: pageState.filterView,
    });

  const openSelectedInExplorer = () => {
    if (!selectedNode) {
      return;
    }
    onOpenExplorer(buildHandoffEntry(selectedNode));
  };

  const overviewState = useMemo(
    () =>
      deriveOverviewDisplayState({
        isLoading: graph.isLoading,
        nodeCount: graph.nodeCount,
        loadError: graph.loadError,
        failedModels: graph.progress?.failedModels ?? [],
        complete: graph.progress?.complete ?? false,
      }),
    [graph.isLoading, graph.nodeCount, graph.loadError, graph.progress],
  );

  useEffect(() => {
    if (!landing.revealed || graph.nodeCount === 0) {
      return;
    }
    if (!pageState.filterModel && !pageState.filterView) {
      return;
    }
    const visibleCount = graph.nodes.filter((node) =>
      nodeIsVisibleInOverview(node, {
        filterModel: pageState.filterModel,
        filterView: pageState.filterView,
        showIsolatedNodes: pageState.showIsolatedNodes,
        dataModels,
        views: filterViews,
        links: graph.links,
      }),
    ).length;
    if (visibleCount === 0) {
      onPageStateChange({ filterModel: null, filterView: null });
    }
  }, [
    landing.revealed,
    graph.nodeCount,
    graph.nodes,
    graph.links,
    pageState.filterModel,
    pageState.filterView,
    pageState.showIsolatedNodes,
    filterViews,
    dataModels,
    onPageStateChange,
  ]);

  if (webglLost) {
    return (
      <div className="h-screen w-full bg-background">
        <WebGLFallback onOpenExplorer={onOpenBareExplorer} />
      </div>
    );
  }

  return (
    <div className="relative h-screen w-full overflow-hidden" style={{ background: '#0b0e18' }}>
<ProjectGraph3D
        nodes={graph.nodes}
        links={graph.links}
        dimmed={!landing.revealed}
        selectedNodeId={snapshot.selectedNodeId}
        onSelectNode={setSelectedNodeId}
        onOpenNodeInExplorer={(nodeId) => {
          const node = graph.nodes.find((item) => item.id === nodeId);
          if (node) {
            onOpenExplorer(buildHandoffEntry(node));
          }
        }}
        onClearSelection={() => setSelectedNodeId(null)}
        filterModel={pageState.filterModel}
        filterView={pageState.filterView}
        showIsolatedNodes={pageState.showIsolatedNodes}
        filterDataModels={dataModels}
        filterViews={filterViews}
        layoutSpacing={pageState.landingLayoutSpacing}
        onContextLost={() => setWebglLost(true)}
        colourAssignment={colourAssignment}
      />
      <OverviewStatus
        state={overviewState}
        failedModels={graph.progress?.failedModels ?? []}
      />
      {landing.revealed ? (
        <GraphFilterSidebar
          dataModels={dataModels}
          nodes={graph.nodes}
          filterModel={pageState.filterModel}
          filterView={pageState.filterView}
          showIsolatedNodes={pageState.showIsolatedNodes}
          onSelectModel={(modelKey) => {
            onPageStateChange({
              filterModel: modelKey,
              filterView: null,
            });
          }}
          onSelectView={(viewKey) => {
            onPageStateChange({ filterView: viewKey });
          }}
          onClearFilters={() => {
            onPageStateChange({ filterModel: null, filterView: null });
          }}
          onToggleIsolatedNodes={() => {
            onPageStateChange({ showIsolatedNodes: !pageState.showIsolatedNodes });
          }}
        />
      ) : null}
      {landing.revealed && graph.nodeCount > 0 ? (
        <LandingSpacingControls
          spacing={pageState.landingLayoutSpacing}
          onSpacingChange={(landingLayoutSpacing) => {
            onPageStateChange({ landingLayoutSpacing });
          }}
        />
      ) : null}
      <LandingOverlay
        revealed={landing.revealed}
        canReveal={landing.canReveal}
        nodeCount={graph.nodeCount}
        maxNodes={maxNodes}
        totalNodeCount={graph.totalNodeCount}
        degreeCapApplied={graph.degreeCapApplied}
        isLoading={graph.isLoading || isLoadingModels}
        isLoadingModels={isLoadingModels}
        loadError={graph.loadError}
        atNodeCap={atNodeCap}
        dataModels={dataModels}
        selectedModelKeys={selectedModelKeys}
        onToggleModel={handleToggleModel}
        onReveal={landing.reveal}
        onOpen2DViewer={landing.goToExplorer}
      />
      {landing.revealed ? (
        <div className="pointer-events-none absolute right-4 top-4 z-30">
          <Button
            variant="outline"
            size="sm"
            className="pointer-events-auto shadow-lg"
            onClick={onOpenBareExplorer}
          >
            Open 2D viewer
          </Button>
        </div>
      ) : null}
      {landing.revealed ? (
        <LoadProgress
          nodeCount={graph.nodeCount}
          isLoading={graph.isLoading}
          onCancel={graph.cancelLoad}
        />
      ) : null}
      {selectedNode && landing.revealed ? (
        <NodeSelectionCard
          label={selectedNode.label}
          description={getNodeDescription(selectedNode)}
          viewType={selectedNode.viewTypes[0] ?? 'Uncategorized'}
          colourAssignment={colourAssignment}
          onOpenInExplorer={openSelectedInExplorer}
          onDismiss={() => setSelectedNodeId(null)}
        />
      ) : null}
    </div>
  );
}
