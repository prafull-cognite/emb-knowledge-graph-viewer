/** Compute label opacity based on zoom level and text fade threshold. */
export function labelOpacity(
  zoom: number,
  textFadeThreshold: number,
  emphasisDimmed: boolean,
): number {
  if (emphasisDimmed) return 0.12;

  // Obsidian-style: labels fade as you zoom out
  const fadeStart = 0.8 + textFadeThreshold * 0.5;
  const fadeEnd = 0.15 + textFadeThreshold * 0.1;

  if (zoom >= fadeStart) return 1;
  if (zoom <= fadeEnd) return 0;

  return (zoom - fadeEnd) / (fadeStart - fadeEnd);
}

/** LOD tier based on zoom. */
export function zoomLod(zoom: number): 'high' | 'mid' | 'low' {
  if (zoom > 0.5) return 'high';
  if (zoom > 0.2) return 'mid';
  return 'low';
}

/** Whether edge labels should be shown at this zoom level. */
export function showEdgeLabels(zoom: number): boolean {
  return zoom > 0.5;
}

export interface EdgeLabelCandidate {
  id: string;
  sourceId: string;
  targetId: string;
  /** Type identity: assignment key, edge-type ref, or `dr:<label>` for direct relations. */
  labelKey: string;
  curveOffset: number;
  showLabel: boolean;
}

export interface EdgeLabelDecision {
  showLabel: boolean;
  /** Total rendered edges in this (pair + type) group, for the `×N` suffix. */
  labelCount: number;
}

/**
 * Aggregate edge labels (spec 003 follow-on, layer 1): at most one label per
 * (source, target, type) group, placed on the median candidate of the fan.
 * Prevents duplicate label piles for parallel same-type edges (e.g. 142
 * diagrams.AssetLink edges). Collision/priority culling is a separate layer.
 */
export function aggregateEdgeLabels(
  edges: EdgeLabelCandidate[],
): Map<string, EdgeLabelDecision> {
  const groups = new Map<string, EdgeLabelCandidate[]>();
  for (const edge of edges) {
    const key = `${edge.sourceId}\t${edge.targetId}\t${edge.labelKey}`;
    const list = groups.get(key) ?? [];
    list.push(edge);
    groups.set(key, list);
  }

  const decisions = new Map<string, EdgeLabelDecision>();
  for (const group of groups.values()) {
    const candidates = group
      .filter((e) => e.showLabel)
      .sort((a, b) => a.curveOffset - b.curveOffset);
    const representative =
      candidates.length > 0
        ? candidates[Math.floor(candidates.length / 2)]
        : undefined;
    for (const edge of group) {
      decisions.set(edge.id, {
        showLabel: edge.id === representative?.id,
        labelCount: group.length,
      });
    }
  }
  return decisions;
}
