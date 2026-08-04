type SimNode = {
  id?: string | number;
  x?: number;
  y?: number;
  z?: number;
  vx?: number;
  vy?: number;
  vz?: number;
};

/** Pull low-degree (orphan) nodes toward the origin to shrink the outer sphere. */
export function createOrphanPullForce(
  strength: number,
  degreesById: Map<string, number>,
): {
  initialize: (nodes: SimNode[]) => void;
  (alpha: number): void;
} {
  let nodes: SimNode[] = [];

  const force = (alpha: number) => {
    if (strength <= 0) {
      return;
    }
    for (const node of nodes) {
      const id = String(node.id ?? '');
      const degree = degreesById.get(id) ?? 0;
      if (degree > 1) {
        continue;
      }
      const scale = strength * alpha;
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      const z = node.z ?? 0;
      node.vx = (node.vx ?? 0) - x * scale;
      node.vy = (node.vy ?? 0) - y * scale;
      node.vz = (node.vz ?? 0) - z * scale;
    }
  };

  force.initialize = (simNodes: SimNode[]) => {
    nodes = simNodes;
  };

  return force;
}
