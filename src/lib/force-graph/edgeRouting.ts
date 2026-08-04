/**
 * Edge routing for readable 2D force graphs.
 *
 * Design rules (vs Obsidian core):
 * - Obsidian: straight WebGL lines, thin, rely on physics only — fine for wiki graphs,
 *   poor for industrial hub-and-spoke (all links pile through center).
 * - Us: quadratic Bézier with fan-out offsets for edges sharing a source (synapse fan).
 * - Endpoints inset to node border (not center) to declutter hubs.
 * - Parallel edges between same pair get additional perpendicular spread.
 */

export interface EdgeEndpoint {
  x: number;
  y: number;
  radius: number;
}

export interface QuadraticEdgePath {
  start: { x: number; y: number };
  control: { x: number; y: number };
  end: { x: number; y: number };
  /** Unit tangent at end (for arrowheads). */
  endTangent: { x: number; y: number };
}

export interface EdgeOffsetInput {
  id: string;
  sourceId: string;
  targetId: string;
}

/** Distribute fan-out offsets for edges sharing the same source (outbound fan). */
export function assignSourceFanOffsets(
  edges: EdgeOffsetInput[],
): Map<string, number> {
  const bySource = new Map<string, string[]>();
  for (const edge of edges) {
    const list = bySource.get(edge.sourceId) ?? [];
    list.push(edge.id);
    bySource.set(edge.sourceId, list);
  }

  const offsets = new Map<string, number>();
  for (const ids of bySource.values()) {
    distributeSymmetric(ids, offsets);
  }
  return offsets;
}

/** Extra spread for multiple edges between the same directed pair. */
export function assignParallelPairOffsets(
  edges: EdgeOffsetInput[],
  baseOffsets: Map<string, number>,
): Map<string, number> {
  const byPair = new Map<string, string[]>();
  for (const edge of edges) {
    const key = `${edge.sourceId}\t${edge.targetId}`;
    const list = byPair.get(key) ?? [];
    list.push(edge.id);
    byPair.set(key, list);
  }

  const result = new Map(baseOffsets);
  for (const ids of byPair.values()) {
    if (ids.length <= 1) continue;
    const parallel = new Map<string, number>();
    distributeSymmetric(ids, parallel);
    for (const id of ids) {
      const fan = result.get(id) ?? 0;
      const par = parallel.get(id) ?? 0;
      result.set(id, fan + par * 0.35);
    }
  }
  return result;
}

function distributeSymmetric(ids: string[], out: Map<string, number>): void {
  const n = ids.length;
  if (n === 1) {
    out.set(ids[0]!, 0);
    return;
  }
  ids.forEach((id, i) => {
    out.set(id, (i / (n - 1)) * 2 - 1);
  });
}

/** Build quadratic path with border inset and perpendicular bow. */
export function buildQuadraticEdgePath(
  src: EdgeEndpoint,
  tgt: EdgeEndpoint,
  curveOffset: number,
  curveStrength: number,
): QuadraticEdgePath {
  const dx = tgt.x - src.x;
  const dy = tgt.y - src.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  const start = {
    x: src.x + ux * (src.radius + 3),
    y: src.y + uy * (src.radius + 3),
  };
  const end = {
    x: tgt.x - ux * (tgt.radius + 4),
    y: tgt.y - uy * (tgt.radius + 4),
  };

  const chordDx = end.x - start.x;
  const chordDy = end.y - start.y;
  const chord = Math.hypot(chordDx, chordDy) || 1;

  const mx = (start.x + end.x) / 2;
  const my = (start.y + end.y) / 2;
  const perpX = -chordDy / chord;
  const perpY = chordDx / chord;

  const bow = chord * 0.22 * curveStrength * curveOffset;
  const control = { x: mx + perpX * bow, y: my + perpY * bow };

  const t = 0.92;
  const mt = 1 - t;
  const nearEndX =
    mt * mt * start.x + 2 * mt * t * control.x + t * t * end.x;
  const nearEndY =
    mt * mt * start.y + 2 * mt * t * control.y + t * t * end.y;
  const tdx = end.x - nearEndX;
  const tdy = end.y - nearEndY;
  const tlen = Math.hypot(tdx, tdy) || 1;

  return {
    start,
    control,
    end,
    endTangent: { x: tdx / tlen, y: tdy / tlen },
  };
}

/** Sample quadratic Bézier for dashed strokes or hit-testing. */
export function sampleQuadraticPath(
  path: QuadraticEdgePath,
  segments = 20,
): Array<{ x: number; y: number }> {
  const { start, control, end } = path;
  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const mt = 1 - t;
    points.push({
      x: mt * mt * start.x + 2 * mt * t * control.x + t * t * end.x,
      y: mt * mt * start.y + 2 * mt * t * control.y + t * t * end.y,
    });
  }
  return points;
}

/** Alpha by emphasis — hairline background, bright foreground (Obsidian-like). */
export function edgeEmphasisAlpha(emphasis: string): number {
  switch (emphasis) {
    case 'selected':
    case 'hovered':
      return 0.9;
    case 'connected':
      return 0.7;
    case 'dimmed':
      return 0.05;
    default:
      return 0.28;
  }
}
