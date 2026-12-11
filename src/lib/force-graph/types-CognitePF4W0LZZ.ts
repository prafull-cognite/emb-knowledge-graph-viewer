import type { GraphEdge, GraphNode } from '@/lib/graphTypes';

export interface ColorGroup {
  query: string;
  color: string;
}

export interface GraphSettings {
  search: string;
  showOrphans: boolean;
  hiddenViewTypes: string[];
  hiddenRelationTypes: string[];
  localDepth: number | null;
  colorGroups: ColorGroup[];
  showArrows: boolean;
  textFadeThreshold: number;
  nodeSizeMultiplier: number;
  linkThicknessMultiplier: number;
  centerStrength: number;
  repelStrength: number;
  linkStrength: number;
  linkDistance: number;
  typeClusterStrength: number;
  edgeCurveStrength: number;
  schemaVersion: number;
}

export const GRAPH_SETTINGS_SCHEMA_VERSION = 3;

export const DEFAULT_GRAPH_SETTINGS: GraphSettings = {
  search: '',
  showOrphans: true,
  hiddenViewTypes: [],
  hiddenRelationTypes: [],
  localDepth: null,
  colorGroups: [],
  showArrows: true,
  textFadeThreshold: 0,
  nodeSizeMultiplier: 1,
  linkThicknessMultiplier: 1,
  centerStrength: 0.5,
  repelStrength: 12,
  linkStrength: 0.85,
  linkDistance: 280,
  typeClusterStrength: 0,
  edgeCurveStrength: 0.45,
  schemaVersion: GRAPH_SETTINGS_SCHEMA_VERSION,
};

export interface ForceParams {
  centerStrength: number;
  repelStrength: number;
  linkStrength: number;
  linkDistance: number;
  typeClusterStrength: number;
}

export type NodeEmphasis =
  | 'selected'
  | 'hovered'
  | 'connected'
  | 'dimmed'
  | 'normal';

export interface SimNode {
  id: string;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface SimLink {
  source: string;
  target: string;
}

export interface ForceLayoutEngine {
  setGraph(nodes: GraphNode[], edges: GraphEdge[]): void;
  setParams(params: ForceParams): void;
  onTick(callback: (nodes: SimNode[]) => void): void;
  reheat(alpha?: number): void;
  setFixed(id: string, x: number, y: number): void;
  releaseFixed(id: string): void;
  getNodePositions(): Map<string, { x: number; y: number }>;
  dispose(): void;
}

export interface RenderNodeStyle {
  id: string;
  x: number;
  y: number;
  label: string;
  color: string;
  /** Additional leaf-view type colours, drawn as ring segments (spec 003 FR-009). */
  secondaryColors?: string[];
  borderColor: string;
  radius: number;
  fontSize: number;
  emphasis: NodeEmphasis;
  labelAlpha: number;
  displayAlpha: number;
  focusRingAlpha: number;
  visible: boolean;
}

export interface RenderEdgeStyle {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
  color: string;
  width: number;
  dashed: boolean;
  emphasis: NodeEmphasis;
  displayAlpha: number;
  visible: boolean;
  curveOffset: number;
  /** Show the edge-type label at the curve midpoint (hover/selection, spec 003 FR-019). */
  showLabel?: boolean;
  /** Parallel edges in this (pair + type) group; label renders `×N` when > 1. */
  labelCount?: number;
}

export interface RenderDebugInfo {
  rendererReady: boolean;
  canvasWidth: number;
  canvasHeight: number;
  viewportZoom: number;
  viewportCenterX: number;
  viewportCenterY: number;
  renderedNodes: number;
  renderedEdges: number;
  spriteCount: number;
}

export interface PixiGraphRenderer {
  init(container: HTMLElement, isDark: boolean): Promise<void>;
  resize(width: number, height: number): void;
  render(
    nodes: RenderNodeStyle[],
    edges: RenderEdgeStyle[],
    showArrows: boolean,
    edgeCurveStrength: number,
  ): void;
  getDebugInfo(): RenderDebugInfo;
  screenToWorld(screenX: number, screenY: number): { x: number; y: number };
  worldToScreen(worldX: number, worldY: number): { x: number; y: number };
  getZoom(): number;
  fitToContent(padding?: number): void;
  zoomIn(): void;
  zoomOut(): void;
  onNodeClick(callback: (nodeId: string) => void): void;
  onNodeDoubleClick(callback: (nodeId: string) => void): void;
  onNodeRightClick(callback: (nodeId: string, screenX: number, screenY: number) => void): void;
  onEdgeClick(callback: (edgeId: string) => void): void;
  onBackgroundClick(callback: () => void): void;
  onNodeHover(callback: (nodeId: string | null) => void): void;
  onNodeDrag(callback: (nodeId: string, worldX: number, worldY: number) => void): void;
  onNodeDragEnd(callback: (nodeId: string) => void): void;
  dispose(): void;
}
