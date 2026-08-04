import type { ForceParams, GraphSettings } from './types';

/** Map Obsidian slider values to d3-force parameters. */
export function mapSettingsToForceParams(settings: GraphSettings): ForceParams {
  return {
    centerStrength: settings.centerStrength * 0.05,
    repelStrength: -settings.repelStrength * 30,
    linkStrength: settings.linkStrength,
    linkDistance: settings.linkDistance,
    typeClusterStrength: settings.typeClusterStrength,
  };
}

/** Compute per-link strength with degree normalisation. */
export function linkStrengthForEdge(
  baseStrength: number,
  sourceDegree: number,
  targetDegree: number,
): number {
  const minDeg = Math.min(sourceDegree, targetDegree);
  return baseStrength / (1 + minDeg);
}
