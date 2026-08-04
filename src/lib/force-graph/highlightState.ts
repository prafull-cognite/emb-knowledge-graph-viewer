import type { NodeEmphasis } from './types';
import { labelOpacity } from './labelVisibility';

export interface HighlightInput {
  selectedId: string | null;
  hoveredId: string | null;
  neighbours: Set<string>;
}

/** Compute emphasis for a single node given selection/hover state. */
export function nodeEmphasis(
  nodeId: string,
  input: HighlightInput,
): NodeEmphasis {
  const { selectedId, hoveredId, neighbours } = input;

  const activeId = selectedId ?? hoveredId;
  if (!activeId) return 'normal';

  if (nodeId === selectedId) return 'selected';
  if (nodeId === hoveredId && !selectedId) return 'hovered';
  if (neighbours.has(nodeId)) return 'connected';
  return 'dimmed';
}

/** Build emphasis map for all node ids. */
export function buildEmphasisMap(
  nodeIds: string[],
  input: HighlightInput,
): Map<string, NodeEmphasis> {
  const map = new Map<string, NodeEmphasis>();
  for (const id of nodeIds) {
    map.set(id, nodeEmphasis(id, input));
  }
  return map;
}

/** Alpha multiplier for a given emphasis level (labels / legacy). */
export function emphasisAlpha(emphasis: NodeEmphasis): number {
  switch (emphasis) {
    case 'selected':
    case 'hovered':
    case 'connected':
      return 1;
    case 'dimmed':
      return 0.12;
    case 'normal':
      return 1;
  }
}

/** Node fill/stroke alpha — preserves color, dims only non-local nodes. */
export function nodeDisplayAlpha(emphasis: NodeEmphasis): number {
  switch (emphasis) {
    case 'dimmed':
      return 0.12;
    case 'selected':
    case 'hovered':
    case 'connected':
    case 'normal':
      return 1;
  }
}

/** Scale radius for hovered/selected focal nodes. */
export function radiusScaleForEmphasis(emphasis: NodeEmphasis): number {
  if (emphasis === 'hovered' || emphasis === 'selected') return 1.2;
  return 1;
}

/** Whether to draw a white focus ring around the node. */
export function showFocusRing(emphasis: NodeEmphasis): boolean {
  return emphasis === 'hovered' || emphasis === 'selected';
}

/** Edge emphasis — only spokes from the active node brighten; everything else dims. */
export function resolveEdgeEmphasis(
  sourceId: string,
  targetId: string,
  activeId: string | null,
  srcEmphasis: NodeEmphasis,
  tgtEmphasis: NodeEmphasis,
): NodeEmphasis {
  if (!activeId) return 'normal';
  if (srcEmphasis === 'dimmed' && tgtEmphasis === 'dimmed') return 'dimmed';

  if (sourceId === activeId || targetId === activeId) {
    if (srcEmphasis === 'selected' || tgtEmphasis === 'selected') return 'selected';
    if (srcEmphasis === 'hovered' || tgtEmphasis === 'hovered') return 'hovered';
    return 'connected';
  }

  return 'dimmed';
}

/** Width multiplier for edges — boost spokes from focal node. */
export function edgeWidthScaleForEmphasis(emphasis: NodeEmphasis): number {
  switch (emphasis) {
    case 'selected':
    case 'hovered':
      return 1.5;
    case 'connected':
      return 1.2;
    default:
      return 1;
  }
}

/** Label opacity combining zoom fade and emphasis hierarchy. */
export function labelOpacityForEmphasis(
  emphasis: NodeEmphasis,
  zoom: number,
  textFadeThreshold: number,
): number {
  if (emphasis === 'dimmed') return 0.12;

  const zoomFade = labelOpacity(zoom, textFadeThreshold, false);
  if (emphasis === 'hovered' || emphasis === 'selected') return zoomFade;
  return zoomFade;
}

/** Label font size bump for focal node. */
export function labelFontSizeForEmphasis(baseFontSize: number, emphasis: NodeEmphasis): number {
  if (emphasis === 'hovered' || emphasis === 'selected') return baseFontSize + 2;
  return baseFontSize;
}
