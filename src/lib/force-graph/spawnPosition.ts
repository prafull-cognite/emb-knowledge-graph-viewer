/**
 * Place newly-added nodes near their graph neighbours (radial fan-out),
 * instead of random origin — reduces post-expansion pile-ups.
 */
export function spawnPositionForNewNode(
  nodeId: string,
  edges: { source: string; target: string }[],
  existing: Map<string, { x: number; y: number }>,
  usedAngles: Map<string, number>,
): { x: number; y: number } {
  const anchorIds: string[] = [];
  for (const edge of edges) {
    if (edge.source === nodeId && existing.has(edge.target)) {
      anchorIds.push(edge.target);
    } else if (edge.target === nodeId && existing.has(edge.source)) {
      anchorIds.push(edge.source);
    }
  }

  if (anchorIds.length === 0) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 80 + Math.random() * 120;
    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist };
  }

  let cx = 0;
  let cy = 0;
  for (const id of anchorIds) {
    const p = existing.get(id)!;
    cx += p.x;
    cy += p.y;
  }
  cx /= anchorIds.length;
  cy /= anchorIds.length;

  const primaryAnchor = anchorIds[0]!;
  const slot = usedAngles.get(primaryAnchor) ?? 0;
  usedAngles.set(primaryAnchor, slot + 1);

  const spread = Math.PI * 0.85;
  const start = -spread / 2;
  const step = anchorIds.length > 1 ? spread / Math.max(anchorIds.length, 4) : spread / 5;
  const angle = start + step * slot + (Math.random() - 0.5) * 0.15;
  const dist = 100 + slot * 28 + Math.random() * 40;

  return {
    x: cx + Math.cos(angle) * dist,
    y: cy + Math.sin(angle) * dist,
  };
}
