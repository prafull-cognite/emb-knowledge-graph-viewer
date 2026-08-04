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
