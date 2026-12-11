import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { appConfig } from '@/lib/appConfig';
import type { DataModelInfo, GraphNode, ViewDefinition } from '@/lib/graphTypes';
import { getViewColour } from '@/lib/graphTypes';
import type { ColourAssignment } from '@/lib/visual-encoding/colourAssignment';
import {
  landingLayoutSpacingToForces,
} from '@/lib/force-graph-3d/layoutSettings';
import {
  createRendererFactory,
  type Graph3DNode,
  type Graph3DRenderer,
  type RendererFactory,
} from '@/lib/force-graph-3d/rendererFactory';
import { teardownGraph3DRenderer } from '@/lib/force-graph-3d/teardown';
import { nodeIsVisibleInOverview } from '@/lib/landing/graphFilter';
import type { LandingGraphLink } from '@/lib/landing/linkResolver';
import { countConnections } from '@/lib/landing/linkResolver';

const RendererFactoryContext = createContext<RendererFactory>(createRendererFactory());

const DOUBLE_CLICK_MS = 400;

export function RendererFactoryProvider({
  factory,
  children,
}: {
  factory: RendererFactory;
  children: ReactNode;
}) {
  return <RendererFactoryContext.Provider value={factory}>{children}</RendererFactoryContext.Provider>;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ProjectGraph3D({
  nodes,
  links,
  dimmed = false,
  selectedNodeId = null,
  onSelectNode,
  onOpenNodeInExplorer,
  onClearSelection,
  onContextLost,
  filterModel = null,
  filterView = null,
  showIsolatedNodes = true,
  filterDataModels = [],
  filterViews = [],
  layoutSpacing = 50,
  colourAssignment,
}: {
  nodes: GraphNode[];
  links: LandingGraphLink[];
  dimmed?: boolean;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
  onOpenNodeInExplorer?: (nodeId: string) => void;
  onClearSelection?: () => void;
  onContextLost?: () => void;
  filterModel?: string | null;
  filterView?: string | null;
  showIsolatedNodes?: boolean;
  filterDataModels?: DataModelInfo[];
  filterViews?: ViewDefinition[];
  layoutSpacing?: number;
  colourAssignment?: ColourAssignment | null;
}) {
  const injectedFactory = useContext(RendererFactoryContext);
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<Graph3DRenderer | null>(null);
  const graphNodesRef = useRef<Graph3DNode[]>([]);
  const lastClickRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });
  const onSelectNodeRef = useRef(onSelectNode);
  const onOpenNodeInExplorerRef = useRef(onOpenNodeInExplorer);
  const onContextLostRef = useRef(onContextLost);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const degrees = useMemo(() => countConnections(links), [links]);
  const layoutForces = useMemo(
    () => landingLayoutSpacingToForces(layoutSpacing),
    [layoutSpacing],
  );
  const cameraDistanceRef = useRef(layoutForces.cameraDistance);
  cameraDistanceRef.current = layoutForces.cameraDistance;
  const hasFramedRef = useRef(false);

  onSelectNodeRef.current = onSelectNode;
  onOpenNodeInExplorerRef.current = onOpenNodeInExplorer;
  onContextLostRef.current = onContextLost;

  const frameWholeGraph = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer) {
      return;
    }
    const distance = cameraDistanceRef.current;
    renderer.cameraPosition({ x: 0, y: 0, z: distance }, { x: 0, y: 0, z: 0 }, 800);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }

    const factory = injectedFactory ?? createRendererFactory();
    const renderer = factory.create(container);
    rendererRef.current = renderer;
    renderer.enableNodeDrag(true);
    renderer.onNodeHover((node: Graph3DNode | null) => setHoveredId(node?.id ?? null));

    renderer.onNodeClick((node) => {
      const now = Date.now();
      const last = lastClickRef.current;
      if (
        last.id === node.id &&
        now - last.time < DOUBLE_CLICK_MS &&
        onOpenNodeInExplorerRef.current
      ) {
        lastClickRef.current = { id: '', time: 0 };
        onOpenNodeInExplorerRef.current(node.id);
        return;
      }
      lastClickRef.current = { id: node.id, time: now };
      onSelectNodeRef.current?.(node.id);
      renderer.focusOnNode(node, 800);
    });

    let autoRotate = !prefersReducedMotion();
    let disposing = false;
    const stopAutoRotate = () => {
      autoRotate = false;
    };

    renderer.onEngineTick(() => {
      if (!autoRotate) {
        return;
      }
      const angle = appConfig.landing.idleRotationSpeed;
      const distance = cameraDistanceRef.current;
      renderer.cameraPosition({
        x: Math.cos(angle) * distance,
        y: distance * 0.25,
        z: Math.sin(angle) * distance,
      });
    });

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (!disposing) {
        onContextLostRef.current?.();
      }
    };

    container.addEventListener('pointerdown', stopAutoRotate);
    container.addEventListener('wheel', stopAutoRotate);

    const canvas = container.querySelector('canvas');
    if (canvas) {
      canvas.addEventListener('webglcontextlost', handleContextLost);
    }

    return () => {
      disposing = true;
      if (canvas) {
        canvas.removeEventListener('webglcontextlost', handleContextLost);
      }
      container.removeEventListener('pointerdown', stopAutoRotate);
      container.removeEventListener('wheel', stopAutoRotate);
      teardownGraph3DRenderer(rendererRef.current);
      rendererRef.current = null;
      graphNodesRef.current = [];
    };
  }, [injectedFactory]);

  useEffect(() => {
    if (selectedNodeId) {
      const renderer = rendererRef.current;
      const graphNode = graphNodesRef.current.find((node) => node.id === selectedNodeId);
      if (renderer && graphNode) {
        renderer.focusOnNode(graphNode, 800);
      }
      return;
    }
    if (nodes.length === 0) {
      hasFramedRef.current = false;
      return;
    }
    if (!hasFramedRef.current) {
      hasFramedRef.current = true;
      frameWholeGraph();
    }
  }, [selectedNodeId, nodes.length, frameWholeGraph]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) {
      return;
    }

    const graphNodes = nodes.map((node) => ({
      id: node.id,
      name: node.label,
      val: Math.max(1, Math.sqrt(degrees.get(node.id) ?? 1)),
    }));
    graphNodesRef.current = graphNodes;
    const graphLinks = links.map((link) => ({ source: link.source, target: link.target }));

    renderer.graphData(graphNodes, graphLinks).nodeVal((node) => node.val ?? 1);

    if (graphNodes.length > 0) {
      renderer.setForceLayout(layoutForces, degrees);
    }
  }, [nodes, links, degrees, layoutForces]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) {
      return;
    }

    const filterOptions = {
      filterModel,
      filterView,
      showIsolatedNodes,
      dataModels: filterDataModels,
      views: filterViews,
      links,
    };

    renderer
      .nodeColor((node) => {
        const source = nodes.find((item) => item.id === node.id);
        if (!source) {
          return '#888888';
        }
        const viewType = source.viewTypes[0] ?? 'default';
        const base = colourAssignment?.colorForViewType(viewType) ?? getViewColour(viewType);
        const visible = nodeIsVisibleInOverview(source, filterOptions);
        const isSelected = selectedNodeId === node.id;
        const isHighlighted = hoveredId === node.id || isSelected;
        if (!visible) {
          return `${base}10`;
        }
        if (!isHighlighted && hoveredId) {
          return dimmed ? `${base}26` : `${base}55`;
        }
        if (!isHighlighted && dimmed) {
          return `${base}26`;
        }
        if (!isHighlighted && (filterModel || filterView)) {
          return `${base}55`;
        }
        return base;
      })
      .linkColor((link) => {
        const sourceNode = nodes.find((item) => item.id === link.source);
        const targetNode = nodes.find((item) => item.id === link.target);
        const sourceVisible =
          sourceNode && nodeIsVisibleInOverview(sourceNode, filterOptions);
        const targetVisible =
          targetNode && nodeIsVisibleInOverview(targetNode, filterOptions);
        if (!sourceVisible || !targetVisible) {
          return '#44444410';
        }
        return dimmed ? '#44444444' : '#99999999';
      })
      .nodeLabel((node) => {
        if (hoveredId === node.id || selectedNodeId === node.id) {
          return node.name ?? node.id;
        }
        return '';
      });
  }, [
    nodes,
    links,
    hoveredId,
    dimmed,
    selectedNodeId,
    filterModel,
    filterView,
    showIsolatedNodes,
    filterDataModels,
    filterViews,
    colourAssignment,
  ]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      data-testid="project-graph-3d"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          onClearSelection?.();
        }
      }}
    />
  );
}
