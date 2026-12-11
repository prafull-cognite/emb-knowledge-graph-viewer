import type { GraphEdge, GraphNode } from '@/lib/graphTypes';
import {
  darkenColour,
  getRelationStyle,
  getViewColour,
} from '@/lib/graphTypes';

import type { ColourAssignment } from '@/lib/visual-encoding/colourAssignment';
import type { EdgeAssignment } from '@/lib/visual-encoding/edgeAssignment';

import type { ColorGroup } from './types';

/** Build degree map from edges whose endpoints are in nodeIds. */
export function buildDegreeMap(
  nodeIds: Set<string>,
  edges: GraphEdge[],
): Map<string, number> {
  const degreeMap = new Map<string, number>();
  for (const edge of edges) {
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target)) {
      degreeMap.set(edge.source, (degreeMap.get(edge.source) ?? 0) + 1);
      degreeMap.set(edge.target, (degreeMap.get(edge.target) ?? 0) + 1);
    }
  }
  return degreeMap;
}

/** Resolve node colour from color groups (top-down priority) or view type. */
export function resolveNodeColor(
  node: GraphNode,
  colorGroups: ColorGroup[],
  colourAssignment?: ColourAssignment | null,
): string {
  const label = node.label.toLowerCase();
  const types = node.viewTypes.map((t) => t.toLowerCase());

  for (const group of colorGroups) {
    const q = group.query.toLowerCase().trim();
    if (!q) continue;
    if (label.includes(q) || types.some((t) => t.includes(q))) {
      return group.color;
    }
  }

  if (colourAssignment) return colourAssignment.colorForNode(node.viewTypes).primary;

  const primaryViewType = node.viewTypes[0] ?? 'unknown';
  return getViewColour(primaryViewType);
}

/** Secondary type colours for the multi-view ring (spec 003 FR-009). */
export function resolveSecondaryColors(
  node: GraphNode,
  colourAssignment?: ColourAssignment | null,
): string[] {
  if (!colourAssignment) return [];
  return colourAssignment.colorForNode(node.viewTypes).secondary;
}

/** Estimate horizontal label width for layout (matches ~160px max in renderer). */
export function estimateLabelWidth(label: string, fontSize = 11): number {
  const charWidth = fontSize * 0.55;
  return Math.min(160, label.length * charWidth);
}

/**
 * Collision radius including dot + label space to the right.
 * Prevents the label overlaps visible in dense expansions.
 */
export function computeCollisionRadius(
  dotRadius: number,
  label: string,
  fontSize = 11,
): number {
  const labelW = estimateLabelWidth(label, fontSize);
  // Elliptical bound: dot + half label width as horizontal extent
  return dotRadius + 10 + labelW * 0.45;
}

/** Per-node charge scales with collision footprint — damped to avoid sparse starbursts. */
export function chargeStrengthForNode(
  baseRepel: number,
  collisionRadius: number,
): number {
  const scale = 0.85 + collisionRadius / 120;
  return baseRepel * scale;
}

/** Link rest length — clearance floor scales down when slider requests tighter packing. */
export function linkDistanceForEndpoints(
  baseDistance: number,
  srcCollision: number,
  tgtCollision: number,
  defaultLinkDistance = 280,
): number {
  const clearance = srcCollision + tgtCollision + 24;
  const factor = Math.min(1, baseDistance / defaultLinkDistance);
  return Math.max(baseDistance, clearance * factor);
}

/** Compute node dot radius from degree and settings. */
export function computeNodeRadius(
  degree: number,
  isOrigin: boolean,
  nodeSizeMultiplier: number,
): number {
  let radius = nodeSizeMultiplier * (4 + Math.sqrt(degree) * 2);
  if (isOrigin) radius = Math.min(radius + 4, radius * 1.2);
  return Math.min(28, Math.max(6, Math.round(radius)));
}

/** Compute label font size from degree and origin status. */
export function computeFontSize(degree: number, isOrigin: boolean): number {
  if (isOrigin) return 13;
  if (degree >= 4) return 12;
  return 11;
}

export interface NodeVisualMetrics {
  color: string;
  secondaryColors: string[];
  borderColor: string;
  radius: number;
  fontSize: number;
  degree: number;
}

/** Compute all visual metrics for a node. */
export function computeNodeMetrics(
  node: GraphNode,
  degree: number,
  isOrigin: boolean,
  isDark: boolean,
  colorGroups: ColorGroup[],
  nodeSizeMultiplier: number,
  colourAssignment?: ColourAssignment | null,
): NodeVisualMetrics {
  const color = resolveNodeColor(node, colorGroups, colourAssignment);
  return {
    color,
    secondaryColors: resolveSecondaryColors(node, colourAssignment),
    borderColor: darkenColour(color, isDark ? 0.25 : 0.15),
    radius: computeNodeRadius(degree, isOrigin, nodeSizeMultiplier),
    fontSize: computeFontSize(degree, isOrigin),
    degree,
  };
}

export interface EdgeVisualMetrics {
  color: string;
  width: number;
  dashed: boolean;
}

/** Compute edge visual metrics. */
export function computeEdgeMetrics(
  edge: GraphEdge,
  linkThicknessMultiplier: number,
  edgeAssignment?: EdgeAssignment | null,
): EdgeVisualMetrics {
  const relationType = edge.relationType ?? 'edge';
  const relationKey =
    relationType === 'directRelation'
      ? `dr:${edge.label}`
      : edge.edgeType
        ? `${edge.edgeType.space}/${edge.edgeType.externalId}`
        : edge.label;
  // Assigned edge types (spec 003 FR-015): locked model colour + family width.
  // Direct relations always bypass — uniform dashed amber (FR-019).
  if (relationType !== 'directRelation' && edgeAssignment && edge.edgeType) {
    const assigned = edgeAssignment.styleForEdgeType(
      edge.edgeType.space,
      edge.edgeType.externalId,
    );
    if (assigned) {
      return {
        color: assigned.color,
        width: assigned.width * linkThicknessMultiplier,
        dashed: false,
      };
    }
  }
  const style = getRelationStyle(relationKey, relationType === 'directRelation');
  return {
    color: style.colour,
    width: style.width * linkThicknessMultiplier,
    dashed: style.lineStyle === 'dashed',
  };
}
