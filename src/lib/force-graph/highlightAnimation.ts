import { edgeEmphasisAlpha } from './edgeRouting';
import type { NodeEmphasis } from './types';
import {
  edgeWidthScaleForEmphasis,
  nodeDisplayAlpha,
  radiusScaleForEmphasis,
  showFocusRing,
} from './highlightState';
import { labelOpacity } from './labelVisibility';

/** Fade-in when highlighting — ~2 frames at 60fps. */
export const HIGHLIGHT_FADE_IN_MS = 28;
/** Fade-out when clearing highlight — ~3 frames at 60fps. */
export const HIGHLIGHT_FADE_OUT_MS = 42;

const SETTLE_EPSILON = 0.01;

export interface NodeHighlightTargets {
  nodeAlpha: number;
  radiusScale: number;
  focusRing: number;
  labelAlpha: number;
}

export interface EdgeHighlightTargets {
  alpha: number;
  widthScale: number;
}

export interface HighlightAnimState {
  nodeAlpha: Map<string, number>;
  focusRing: Map<string, number>;
  nodeLabelAlpha: Map<string, number>;
  edgeAlpha: Map<string, number>;
}

export function createHighlightAnimState(): HighlightAnimState {
  return {
    nodeAlpha: new Map(),
    focusRing: new Map(),
    nodeLabelAlpha: new Map(),
    edgeAlpha: new Map(),
  };
}

/** Smooth ease-out — ~99% complete within durationMs, no long exponential tail. */
export function lerpFactor(
  deltaMs: number,
  towardHighlight: boolean,
): number {
  const durationMs = towardHighlight ? HIGHLIGHT_FADE_IN_MS : HIGHLIGHT_FADE_OUT_MS;
  const dt = Math.max(deltaMs, 1);
  return 1 - Math.exp(-dt / (durationMs * 0.38));
}

export function lerpToward(current: number, target: number, factor: number): number {
  if (Math.abs(target - current) < SETTLE_EPSILON) return target;
  return current + (target - current) * factor;
}

export function nodeHighlightTargets(
  emphasis: NodeEmphasis,
  zoom: number,
  textFadeThreshold: number,
): NodeHighlightTargets {
  const zoomFade = labelOpacity(zoom, textFadeThreshold, false);
  const dimmed = emphasis === 'dimmed';
  return {
    nodeAlpha: nodeDisplayAlpha(emphasis),
    radiusScale: radiusScaleForEmphasis(emphasis),
    focusRing: showFocusRing(emphasis) ? 1 : 0,
    labelAlpha: dimmed ? 0.12 : zoomFade,
  };
}

export function edgeHighlightTargets(emphasis: NodeEmphasis): EdgeHighlightTargets {
  return {
    alpha: edgeEmphasisAlpha(emphasis),
    widthScale: edgeWidthScaleForEmphasis(emphasis),
  };
}

function stepScalarMap(
  map: Map<string, number>,
  targets: Map<string, number>,
  deltaMs: number,
  restValue: number,
): boolean {
  let animating = false;
  for (const [id, target] of targets) {
    const current = map.has(id) ? map.get(id)! : restValue;
    const towardHighlight = target > current;
    const factor = lerpFactor(deltaMs, towardHighlight);
    const next = lerpToward(current, target, factor);
    map.set(id, next);
    if (Math.abs(next - target) > SETTLE_EPSILON) animating = true;
  }
  for (const id of map.keys()) {
    if (!targets.has(id)) map.delete(id);
  }
  return animating;
}

/** Advance animated opacity values toward targets. Returns true while still transitioning. */
export function stepHighlightAnimation(
  state: HighlightAnimState,
  nodeTargets: Map<string, NodeHighlightTargets>,
  edgeTargets: Map<string, EdgeHighlightTargets>,
  deltaMs: number,
): boolean {
  const flatNodeAlpha = new Map<string, number>();
  const flatFocus = new Map<string, number>();
  const flatLabel = new Map<string, number>();
  for (const [id, t] of nodeTargets) {
    flatNodeAlpha.set(id, t.nodeAlpha);
    flatFocus.set(id, t.focusRing);
    flatLabel.set(id, t.labelAlpha);
  }

  const flatEdgeAlpha = new Map<string, number>();
  for (const [id, t] of edgeTargets) {
    flatEdgeAlpha.set(id, t.alpha);
  }

  return (
    stepScalarMap(state.nodeAlpha, flatNodeAlpha, deltaMs, 1)
    || stepScalarMap(state.focusRing, flatFocus, deltaMs, 0)
    || stepScalarMap(state.nodeLabelAlpha, flatLabel, deltaMs, 1)
    || stepScalarMap(state.edgeAlpha, flatEdgeAlpha, deltaMs, 0.28)
  );
}

export function readNodeAnim(
  state: HighlightAnimState,
  id: string,
  targets: NodeHighlightTargets,
): Pick<NodeHighlightTargets, 'nodeAlpha' | 'focusRing' | 'labelAlpha'> {
  return {
    nodeAlpha: state.nodeAlpha.get(id) ?? 1,
    focusRing: state.focusRing.get(id) ?? 0,
    labelAlpha: state.nodeLabelAlpha.get(id) ?? targets.labelAlpha,
  };
}

export function readEdgeAnim(
  state: HighlightAnimState,
  id: string,
): Pick<EdgeHighlightTargets, 'alpha'> {
  return {
    alpha: state.edgeAlpha.get(id) ?? 0.28,
  };
}
