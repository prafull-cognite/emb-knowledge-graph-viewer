import type { SimulationNodeDatum } from 'd3-force';

export interface ClusterNode extends SimulationNodeDatum {
  id: string;
  viewType: string;
}

/**
 * Weak same-view-type attraction — forms loose "nuclei" (synapse bundles)
 * while global repulsion keeps types separated.
 */
export function forceViewTypeCluster(strength: number) {
  let nodes: ClusterNode[] = [];

  function force(alpha: number) {
    if (strength <= 0 || nodes.length < 2) return;

    const sums = new Map<string, { x: number; y: number; n: number }>();
    for (const node of nodes) {
      const key = node.viewType;
      const s = sums.get(key) ?? { x: 0, y: 0, n: 0 };
      s.x += node.x ?? 0;
      s.y += node.y ?? 0;
      s.n += 1;
      sums.set(key, s);
    }

    const centroids = new Map<string, { x: number; y: number }>();
    for (const [key, s] of sums) {
      if (s.n > 1) {
        centroids.set(key, { x: s.x / s.n, y: s.y / s.n });
      }
    }

    const k = strength * alpha;
    for (const node of nodes) {
      const c = centroids.get(node.viewType);
      if (!c) continue;
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      node.vx = (node.vx ?? 0) + (c.x - x) * k;
      node.vy = (node.vy ?? 0) + (c.y - y) * k;
    }
  }

  force.initialize = (n: ClusterNode[]) => {
    nodes = n;
  };

  return force;
}
