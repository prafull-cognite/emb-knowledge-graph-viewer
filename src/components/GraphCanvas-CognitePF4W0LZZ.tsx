/**
 * GraphCanvas – PixiJS + d3-force force-directed graph visualization.
 *
 * Features:
 * - Live d3-force simulation with Obsidian-style force sliders
 * - Click node → select, glow, dim non-neighbours
 * - Double-click node → expand neighbours
 * - Right-click context menu → expand / remove / set as origin
 * - Hover tooltip with node details
 * - Degree-based node sizing, view-type colouring
 * - Dark / Light mode aware styling
 */
import { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Maximize2, LayoutGrid, ZoomIn, ZoomOut } from 'lucide-react';
import { useGraphSettingsContext } from '@/contexts/GraphSettingsContext';
import type { GraphNode, GraphEdge } from '@/lib/graphTypes';
import {
  assignParallelPairOffsets,
  assignSourceFanOffsets,
  buildAdjacencyMap,
  buildDegreeMap,
  buildEmphasisMap,
  computeEdgeMetrics,
  computeNodeMetrics,
  createForceLayoutEngine,
  createHighlightAnimState,
  createPixiGraphRenderer,
  edgeHighlightTargets,
  getNeighbours,
  mapSettingsToForceParams,
  nodeHighlightTargets,
  computeVisibleNodeIds,
  countDrawableNodes,
  filterNodesByLegendVisibility,
  readEdgeAnim,
  readNodeAnim,
  aggregateEdgeLabels,
  resolveEdgeEmphasis,
  showEdgeLabels,
  stepHighlightAnimation,
  waitForElementSize,
  type ForceLayoutEngine,
  type PixiGraphRenderer,
  type RenderEdgeStyle,
  type RenderNodeStyle,
} from '@/lib/force-graph';
import type { ColourAssignment } from '@/lib/visual-encoding/colourAssignment';
import type { EdgeAssignment } from '@/lib/visual-encoding/edgeAssignment';

import { GraphTooltip } from './GraphTooltip';

interface GraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Full graph edges for orphan/depth filters (legend may hide display edges). */
  connectivityEdges?: GraphEdge[];
  /** Legend-hidden view types (origin and depth/orphan filters still apply to full store). */
  hiddenNodeTypes?: Set<string>;
  selectedElementId: string | null;
  onSelectElement: (id: string | null, type: 'node' | 'edge' | null) => void;
  onExpandNode: (nodeId: string) => void;
  onRemoveNode: (nodeId: string) => void;
  onSetOrigin: (nodeId: string) => void;
  isLoading: boolean;
  error: string | null;
  isDark: boolean;
  isPropertyPanelOpen: boolean;
  originNodeId?: string | null;
  onClearLegendFilters?: () => void;
  /** Locked colour assignment for the selected model (spec 003). */
  colourAssignment?: ColourAssignment | null;
  /** Locked edge-type assignment for the selected model (spec 003, US5). */
  edgeAssignment?: EdgeAssignment | null;
  /** Legend-hovered edge type key (`space/externalId`); transient, not host-synced. */
  hoveredEdgeTypeKey?: string | null;
}

export interface TooltipData {
  x: number;
  y: number;
  label: string;
  viewTypes: string[];
  properties: Record<string, Record<string, unknown>>;
  type: 'node' | 'edge';
  sourceLabel?: string;
  targetLabel?: string;
}

const EMPTY_NODE_TYPE_SET = new Set<string>();

export function GraphCanvas({
  nodes,
  edges,
  connectivityEdges,
  hiddenNodeTypes,
  selectedElementId,
  onSelectElement,
  onExpandNode,
  onRemoveNode,
  onSetOrigin,
  isLoading,
  error,
  isDark,
  isPropertyPanelOpen,
  originNodeId,
  onClearLegendFilters,
  colourAssignment,
  edgeAssignment,
  hoveredEdgeTypeKey,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ForceLayoutEngine | null>(null);
  const rendererRef = useRef<PixiGraphRenderer | null>(null);
  const positionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const isRendererReadyRef = useRef(false);
  const prevGraphSizeRef = useRef({ nodes: 0, edges: 0 });
  const lastContainerSizeRef = useRef({ width: 0, height: 0 });

  const [rendererError, setRendererError] = useState<string | null>(null);

  const { settings, updateSettings } = useGraphSettingsContext();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    nodeId: string;
  } | null>(null);

  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightAnimRef = useRef(createHighlightAnimState());
  const highlightRafRef = useRef<number | null>(null);
  const highlightKickRef = useRef(false);
  const lastAnimTimeRef = useRef(performance.now());

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const adjacency = useMemo(() => buildAdjacencyMap(edges), [edges]);
  const nodeIds = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
  const degreeMap = useMemo(() => buildDegreeMap(nodeIds, edges), [nodeIds, edges]);

  const edgeConnectivity = connectivityEdges ?? edges;
  const legendHidden = hiddenNodeTypes ?? EMPTY_NODE_TYPE_SET;

  const nodePassesLegend = useCallback(
    (node: GraphNode) => {
      if (legendHidden.size === 0) return true;
      return filterNodesByLegendVisibility([node], legendHidden).length > 0;
    },
    [legendHidden],
  );

  const drawableNodeCount = useMemo(
    () =>
      countDrawableNodes(
        nodes,
        edgeConnectivity,
        {
          search: settings.search,
          showOrphans: settings.showOrphans,
          localDepth: settings.localDepth,
        },
        originNodeId,
        legendHidden,
      ),
    [
      nodes,
      edgeConnectivity,
      settings.search,
      settings.showOrphans,
      settings.localDepth,
      originNodeId,
      legendHidden,
    ],
  );

  const filterRecoveryRef = useRef(false);
  useEffect(() => {
    if (nodes.length === 0 || drawableNodeCount > 0 || filterRecoveryRef.current) {
      return;
    }
    filterRecoveryRef.current = true;
    updateSettings({
      search: '',
      showOrphans: true,
      localDepth: null,
    });
    onClearLegendFilters?.();
  }, [nodes.length, drawableNodeCount, updateSettings, onClearLegendFilters]);

  const visibleNodeIds = useMemo(
    () =>
      computeVisibleNodeIds(
        nodes,
        edgeConnectivity,
        {
          search: settings.search,
          showOrphans: settings.showOrphans,
          localDepth: settings.localDepth,
        },
        originNodeId,
      ),
    [
      nodes,
      edgeConnectivity,
      settings.search,
      settings.showOrphans,
      settings.localDepth,
      originNodeId,
    ],
  );

  const selectedNodeIdForHighlight = useMemo(() => {
    if (!selectedElementId) return null;
    return nodes.some((n) => n.id === selectedElementId) ? selectedElementId : null;
  }, [selectedElementId, nodes]);

  const highlightNeighbours = useMemo(() => {
    const activeId = selectedElementId ?? hoveredNodeId;
    if (!activeId) return new Set<string>();

    const selectedEdge = edges.find((e) => e.id === activeId);
    if (selectedEdge) {
      return new Set([selectedEdge.source, selectedEdge.target]);
    }

    return getNeighbours(activeId, adjacency);
  }, [selectedElementId, hoveredNodeId, adjacency, edges]);

  const buildRenderStyles = useCallback((): {
    renderNodes: RenderNodeStyle[];
    renderEdges: RenderEdgeStyle[];
  } => {
    const zoom = rendererRef.current?.getZoom() ?? 1;
    const activeId = selectedElementId ?? hoveredNodeId;
    const emphasisMap = buildEmphasisMap(
      [...visibleNodeIds],
      {
        selectedId: selectedNodeIdForHighlight,
        hoveredId: hoveredNodeId,
        neighbours: highlightNeighbours,
      },
    );

    const posMap = positionsRef.current;

    const renderNodes: RenderNodeStyle[] = [];
    for (const node of nodes) {
      if (!visibleNodeIds.has(node.id)) continue;
      if (!nodePassesLegend(node) && node.id !== originNodeId) continue;
      const pos = posMap.get(node.id) ?? { x: 0, y: 0 };
      const degree = degreeMap.get(node.id) ?? 0;
      const isOrigin = node.id === originNodeId;
      const metrics = computeNodeMetrics(
        node,
        degree,
        isOrigin,
        isDark,
        settings.colorGroups,
        settings.nodeSizeMultiplier,
        colourAssignment,
      );
      const emphasis = emphasisMap.get(node.id) ?? 'normal';
      const nodeTargets = nodeHighlightTargets(emphasis, zoom, settings.textFadeThreshold);
      const anim = readNodeAnim(highlightAnimRef.current, node.id, nodeTargets);

      renderNodes.push({
        id: node.id,
        x: pos.x,
        y: pos.y,
        label: node.label,
        color: metrics.color,
        secondaryColors: metrics.secondaryColors,
        borderColor: metrics.borderColor,
        radius: metrics.radius * nodeTargets.radiusScale,
        fontSize: metrics.fontSize + 2 * anim.focusRing,
        emphasis,
        labelAlpha: anim.labelAlpha,
        displayAlpha: anim.nodeAlpha,
        focusRingAlpha: anim.focusRing,
        visible: true,
      });
    }

    const renderNodeIds = new Set(renderNodes.map((n) => n.id));
    const edgeInputs = edges
      .filter((e) => renderNodeIds.has(e.source) && renderNodeIds.has(e.target))
      .map((e) => ({ id: e.id, sourceId: e.source, targetId: e.target }));
    const fanOffsets = assignSourceFanOffsets(edgeInputs);
    const curveOffsets = assignParallelPairOffsets(edgeInputs, fanOffsets);

    const renderEdges: RenderEdgeStyle[] = [];
    for (const edge of edges) {
      if (!renderNodeIds.has(edge.source) || !renderNodeIds.has(edge.target)) continue;
      const metrics = computeEdgeMetrics(edge, settings.linkThicknessMultiplier, edgeAssignment);
      const srcEmphasis = emphasisMap.get(edge.source) ?? 'normal';
      const tgtEmphasis = emphasisMap.get(edge.target) ?? 'normal';
      const edgeEmphasis = resolveEdgeEmphasis(
        edge.source,
        edge.target,
        activeId,
        srcEmphasis,
        tgtEmphasis,
      );
      const edgeTargets = edgeHighlightTargets(edgeEmphasis);
      const anim = readEdgeAnim(highlightAnimRef.current, edge.id);

      // Legend-hover isolation (FR-020): dim every edge not of the hovered type.
      let alpha = anim.alpha;
      if (hoveredEdgeTypeKey) {
        const entry = edge.edgeType
          ? edgeAssignment?.entryForKey(
              `${edge.edgeType.space}/${edge.edgeType.externalId}`,
            )
          : undefined;
        if (entry?.key !== hoveredEdgeTypeKey) alpha *= 0.08;
      }

      renderEdges.push({
        id: edge.id,
        sourceId: edge.source,
        targetId: edge.target,
        label: edge.label,
        color: metrics.color,
        width: metrics.width * edgeTargets.widthScale,
        dashed: metrics.dashed,
        emphasis: edgeEmphasis,
        displayAlpha: alpha,
        visible: true,
        curveOffset: curveOffsets.get(edge.id) ?? 0,
        showLabel:
          showEdgeLabels(zoom) &&
          (edge.id === selectedElementId ||
            edgeEmphasis === 'selected' ||
            edgeEmphasis === 'hovered'),
      });
    }

    // Aggregate labels: one per (pair + type) group, `×N` for parallels.
    const edgeById = new Map(edges.map((e) => [e.id, e]));
    const decisions = aggregateEdgeLabels(
      renderEdges.map((re) => {
        const edge = edgeById.get(re.id);
        const labelKey =
          edge?.relationType === 'directRelation'
            ? `dr:${re.label}`
            : edge?.edgeType
              ? (edgeAssignment?.entryForKey(
                  `${edge.edgeType.space}/${edge.edgeType.externalId}`,
                )?.key ?? `${edge.edgeType.space}/${edge.edgeType.externalId}`)
              : re.label;
        return {
          id: re.id,
          sourceId: re.sourceId,
          targetId: re.targetId,
          labelKey,
          curveOffset: re.curveOffset,
          showLabel: re.showLabel ?? false,
        };
      }),
    );
    for (const re of renderEdges) {
      const decision = decisions.get(re.id);
      re.showLabel = decision?.showLabel ?? false;
      re.labelCount = decision?.labelCount ?? 1;
    }

    return { renderNodes, renderEdges };
  }, [
    nodes,
    edges,
    visibleNodeIds,
    selectedElementId,
    hoveredNodeId,
    selectedNodeIdForHighlight,
    highlightNeighbours,
    degreeMap,
    originNodeId,
    isDark,
    settings,
    nodePassesLegend,
    colourAssignment,
    edgeAssignment,
    hoveredEdgeTypeKey,
  ]);

  const computeHighlightTargets = useCallback(() => {
    const zoom = rendererRef.current?.getZoom() ?? 1;
    const activeId = selectedElementId ?? hoveredNodeId;
    const emphasisMap = buildEmphasisMap(
      [...visibleNodeIds],
      {
        selectedId: selectedNodeIdForHighlight,
        hoveredId: hoveredNodeId,
        neighbours: highlightNeighbours,
      },
    );

    const nodeTargets = new Map();
    for (const id of visibleNodeIds) {
      const emphasis = emphasisMap.get(id) ?? 'normal';
      nodeTargets.set(id, nodeHighlightTargets(emphasis, zoom, settings.textFadeThreshold));
    }

    const edgeTargets = new Map();
    for (const edge of edges) {
      if (!visibleNodeIds.has(edge.source) || !visibleNodeIds.has(edge.target)) continue;
      const srcEmphasis = emphasisMap.get(edge.source) ?? 'normal';
      const tgtEmphasis = emphasisMap.get(edge.target) ?? 'normal';
      const edgeEmphasis = resolveEdgeEmphasis(
        edge.source,
        edge.target,
        activeId,
        srcEmphasis,
        tgtEmphasis,
      );
      edgeTargets.set(edge.id, edgeHighlightTargets(edgeEmphasis));
    }

    return { nodeTargets, edgeTargets };
  }, [
    visibleNodeIds,
    selectedElementId,
    hoveredNodeId,
    selectedNodeIdForHighlight,
    highlightNeighbours,
    edges,
    settings.textFadeThreshold,
  ]);

  const computeHighlightTargetsRef = useRef(computeHighlightTargets);
  computeHighlightTargetsRef.current = computeHighlightTargets;

  const scheduleHighlightFrame = useCallback(() => {
    if (highlightRafRef.current != null) return;
    highlightRafRef.current = requestAnimationFrame(() => {
      highlightRafRef.current = null;
      refreshRenderRef.current(true);
    });
  }, []);

  const advanceHighlightAnimation = useCallback(() => {
    const now = performance.now();
    let dt = now - lastAnimTimeRef.current;
    if (highlightKickRef.current) {
      dt = 16;
      highlightKickRef.current = false;
    }
    dt = Math.min(Math.max(dt, 1), 32);
    lastAnimTimeRef.current = now;
    const { nodeTargets, edgeTargets } = computeHighlightTargetsRef.current();
    return stepHighlightAnimation(
      highlightAnimRef.current,
      nodeTargets,
      edgeTargets,
      dt,
    );
  }, []);

  const refreshRender = useCallback((stepHighlight = false) => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const animating = stepHighlight ? advanceHighlightAnimation() : false;
    const { renderNodes, renderEdges } = buildRenderStyles();
    renderer.render(renderNodes, renderEdges, settings.showArrows, settings.edgeCurveStrength);
    if (animating) {
      scheduleHighlightFrame();
    }
  }, [
    advanceHighlightAnimation,
    buildRenderStyles,
    scheduleHighlightFrame,
    settings.showArrows,
    settings.edgeCurveStrength,
  ]);

  const refreshRenderRef = useRef(refreshRender);
  refreshRenderRef.current = refreshRender;

  const loadGraphData = useCallback(
    (fitView = false) => {
      const engine = engineRef.current;
      const renderer = rendererRef.current;
      if (!engine || !renderer || !isRendererReadyRef.current) return;

      engine.setGraph(nodes, edgeConnectivity);
      engine.setParams(mapSettingsToForceParams(settingsRef.current));

      for (const [id, pos] of engine.getNodePositions()) {
        positionsRef.current.set(id, pos);
      }
      refreshRenderRef.current();

      const prev = prevGraphSizeRef.current;
      const graphChanged = nodes.length !== prev.nodes || edges.length !== prev.edges;
      const firstNodes = prev.nodes === 0 && nodes.length > 0;
      if (graphChanged) {
        prevGraphSizeRef.current = { nodes: nodes.length, edges: edges.length };
      }
      if (fitView && nodes.length > 0 && (graphChanged || firstNodes)) {
        requestAnimationFrame(() => {
          renderer.fitToContent(55);
        });
      }
    },
    [nodes, edges, edgeConnectivity],
  );

  const loadGraphDataRef = useRef(loadGraphData);
  loadGraphDataRef.current = loadGraphData;

  const onSelectElementRef = useRef(onSelectElement);
  onSelectElementRef.current = onSelectElement;
  const onExpandNodeRef = useRef(onExpandNode);
  onExpandNodeRef.current = onExpandNode;
  const nodeMapRef = useRef(nodeMap);
  nodeMapRef.current = nodeMap;

  // Init Pixi renderer + force engine
  useEffect(() => {
    if (!containerRef.current) return;
    let disposed = false;

    const init = async () => {
      const container = containerRef.current;
      if (!container) return;

      try {
        setRendererError(null);
        const renderer = createPixiGraphRenderer();
        const { width, height } = await waitForElementSize(container);
        await renderer.init(container, isDark);

        if (disposed) {
          renderer.dispose();
          return;
        }

        rendererRef.current = renderer;
        const engine = createForceLayoutEngine();
        engineRef.current = engine;

        engine.onTick((simNodes) => {
          for (const sn of simNodes) {
            positionsRef.current.set(sn.id, { x: sn.x, y: sn.y });
          }
          refreshRenderRef.current(false);
        });

        renderer.onNodeClick((id) => {
          onSelectElementRef.current(id, 'node');
          setContextMenu(null);
        });

        renderer.onNodeDoubleClick((id) => {
          onExpandNodeRef.current(id);
        });

        renderer.onNodeRightClick((id, sx, sy) => {
          setContextMenu({ x: sx, y: sy, nodeId: id });
        });

        renderer.onBackgroundClick(() => {
          onSelectElementRef.current(null, null);
          setContextMenu(null);
        });

        renderer.onNodeHover((id) => {
          if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
          if (!id) {
            setHoveredNodeId(null);
            setTooltip(null);
            return;
          }
          setHoveredNodeId(id);
          tooltipTimerRef.current = setTimeout(() => {
            const node = nodeMapRef.current.get(id);
            if (!node) return;
            const pos = positionsRef.current.get(id);
            if (!pos) return;
            const screen = renderer.worldToScreen(pos.x, pos.y);
            setTooltip({
              x: screen.x,
              y: screen.y,
              label: node.label,
              viewTypes: node.viewTypes,
              properties: node.properties,
              type: 'node',
            });
          }, 200);
        });

        renderer.onNodeDrag((id, wx, wy) => {
          engine.setFixed(id, wx, wy);
        });

        renderer.onNodeDragEnd((id) => {
          engine.releaseFixed(id);
        });

        isRendererReadyRef.current = true;
        lastContainerSizeRef.current = { width, height };
        if (width > 0 && height > 0) {
          renderer.resize(width, height);
        }
        loadGraphDataRef.current(true);
      } catch (err) {
        if (!disposed) {
          const message =
            err instanceof Error ? err.message : 'Failed to initialize graph renderer';
          setRendererError(message);
        }
      }
    };

    void init();

    return () => {
      disposed = true;
      if (highlightRafRef.current != null) {
        cancelAnimationFrame(highlightRafRef.current);
        highlightRafRef.current = null;
      }
      isRendererReadyRef.current = false;
      engineRef.current?.dispose();
      rendererRef.current?.dispose();
      engineRef.current = null;
      rendererRef.current = null;
    };
  }, [isDark]);

  // Load graph when nodes/edges change
  useEffect(() => {
    loadGraphData(true);
  }, [loadGraphData]);

  const wasLoadingRef = useRef(false);
  useEffect(() => {
    if (wasLoadingRef.current && !isLoading && nodes.length > 0) {
      requestAnimationFrame(() => {
        rendererRef.current?.fitToContent(55);
      });
    }
    wasLoadingRef.current = isLoading;
  }, [isLoading, nodes.length]);

  // Update force params when settings change
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !isRendererReadyRef.current) return;
    engine.setParams(mapSettingsToForceParams(settings));
  }, [
    settings.centerStrength,
    settings.repelStrength,
    settings.linkStrength,
    settings.linkDistance,
    settings.typeClusterStrength,
  ]);

  // Keep viewport sized to the container
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const prev = lastContainerSizeRef.current;
      lastContainerSizeRef.current = { width, height };

      rendererRef.current?.resize(width, height);

      const gainedSize =
        (prev.width === 0 || prev.height === 0) && width > 0 && height > 0;
      if (gainedSize && isRendererReadyRef.current) {
        refreshRenderRef.current();
        requestAnimationFrame(() => {
          rendererRef.current?.fitToContent(55);
        });
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Fit viewport when drawable nodes appear after renderer is ready
  useEffect(() => {
    if (
      !isRendererReadyRef.current ||
      drawableNodeCount === 0 ||
      nodes.length === 0
    ) {
      return;
    }
    requestAnimationFrame(() => {
      rendererRef.current?.fitToContent(55);
    });
  }, [drawableNodeCount, nodes.length]);

  // Kick highlight animation on hover / selection change
  useEffect(() => {
    highlightKickRef.current = true;
    scheduleHighlightFrame();
    refreshRenderRef.current(true);
  }, [selectedElementId, hoveredNodeId, scheduleHighlightFrame]);

  // Re-render on visual setting changes
  useEffect(() => {
    refreshRender();
  }, [
    refreshRender,
    settings.showArrows,
    settings.edgeCurveStrength,
    settings.textFadeThreshold,
    settings.nodeSizeMultiplier,
    settings.linkThicknessMultiplier,
    settings.colorGroups,
    isDark,
  ]);

  const handleFit = useCallback(() => {
    rendererRef.current?.fitToContent(55);
  }, []);

  const handleRelayout = useCallback(() => {
    engineRef.current?.reheat(1);
  }, []);

  const handleZoomIn = useCallback(() => {
    rendererRef.current?.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    rendererRef.current?.zoomOut();
  }, []);

  const handleContainerClick = useCallback(() => {
    setContextMenu(null);
  }, []);

  return (
    <div className="relative h-full min-h-0 w-full min-w-0" onClick={handleContainerClick}>
      <div
        ref={containerRef}
        className={`h-full min-h-0 w-full min-w-0 ${isDark ? 'graph-bg-dark' : 'graph-bg-light'}`}
      />

      {tooltip && (
        <GraphTooltip
          data={tooltip}
          isDark={isDark}
          containerRef={containerRef}
          colourAssignment={colourAssignment}
        />
      )}

      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/40">
          <div className="flex items-center gap-2 rounded-xl border bg-card-background px-5 py-3 shadow-lg">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-background border-t-transparent" />
            <span className="text-sm font-medium">Querying CDF...</span>
          </div>
        </div>
      )}

      {rendererError && (
        <div className="absolute left-1/2 top-4 z-40 max-w-md -translate-x-1/2 rounded-xl border border-destructive/30 bg-background px-4 py-2.5 text-xs text-destructive shadow-lg">
          Graph renderer failed: {rendererError}
        </div>
      )}

      {error && (
        <div className="absolute left-1/2 top-4 z-40 max-w-sm -translate-x-1/2 rounded-xl border border-destructive/30 bg-background px-4 py-2.5 text-xs text-destructive shadow-lg">
          {error}
        </div>
      )}

      {nodes.length > 0 && drawableNodeCount === 0 && !isLoading && !error && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="rounded-xl border bg-card-background px-5 py-3 text-center shadow-lg">
            <p className="text-sm font-medium">All nodes hidden by graph filters</p>
            <p className="mt-1 text-xs text-foreground/60">
              Open Graph Settings and clear search, depth, or orphan filters
            </p>
          </div>
        </div>
      )}

      {nodes.length === 0 && !isLoading && !error && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted-background/50">
              <svg
                className="h-8 w-8 text-foreground/30"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7.5 3.75H6A2.25 2.25 0 003.75 6v1.5M16.5 3.75H18A2.25 2.25 0 0120.25 6v1.5m0 9V18A2.25 2.25 0 0118 20.25h-1.5m-9 0H6A2.25 2.25 0 013.75 18v-1.5M12 9v6m3-3H9"
                />
              </svg>
            </div>
            <p className="text-sm font-medium text-foreground/60">
              No data to display
            </p>
            <p className="mt-1 max-w-[240px] text-xs text-foreground/40">
              Select a Data Model, choose a View, and search for nodes to begin
              exploring.
            </p>
          </div>
        </div>
      )}

      <div
        className={`absolute bottom-4 flex items-center gap-0.5 rounded-xl border bg-card-background p-1 shadow-lg transition-[right] duration-300 ${
          isPropertyPanelOpen ? 'right-[388px]' : 'right-4'
        }`}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleZoomIn}>
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Zoom in</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleZoomOut}>
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Zoom out</TooltipContent>
        </Tooltip>
        <div className="mx-0.5 h-4 w-px bg-border" />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleFit}>
              <Maximize2 className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Fit to viewport</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleRelayout}>
              <LayoutGrid className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Re-layout</TooltipContent>
        </Tooltip>
      </div>

      {contextMenu && (
        <div
          className="fixed z-50"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <DropdownMenu open onOpenChange={() => setContextMenu(null)}>
            <DropdownMenuTrigger asChild>
              <span />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem
                onClick={() => {
                  onExpandNode(contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="text-xs"
              >
                Expand neighbours
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  onSelectElement(contextMenu.nodeId, 'node');
                  setContextMenu(null);
                }}
                className="text-xs"
              >
                Show properties
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  onSetOrigin(contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="text-xs font-medium"
              >
                Set as origin (reset graph)
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  onRemoveNode(contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="text-xs text-destructive"
              >
                Remove from graph
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
}
