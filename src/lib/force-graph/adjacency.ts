import type { GraphEdge } from '@/lib/graphTypes';

/** Undirected adjacency map: nodeId -> Set of neighbour nodeIds. */
export function buildAdjacencyMap(edges: GraphEdge[]): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();

  const addEdge = (a: string, b: string) => {
    if (!adj.has(a)) adj.set(a, new Set());
    adj.get(a)?.add(b);
  };

  for (const edge of edges) {
    addEdge(edge.source, edge.target);
    addEdge(edge.target, edge.source);
  }

  return adj;
}

/** BFS hop distances from originId. Returns Map of nodeId -> hop count. */
export function computeHopDistances(
  originId: string,
  adjacency: Map<string, Set<string>>,
): Map<string, number> {
  const distances = new Map<string, number>();
  if (!originId) return distances;

  const queue: string[] = [originId];
  distances.set(originId, 0);

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) break;
    const currentDist = distances.get(current) ?? 0;
    const neighbours = adjacency.get(current);
    if (!neighbours) continue;

    for (const neighbour of neighbours) {
      if (!distances.has(neighbour)) {
        distances.set(neighbour, currentDist + 1);
        queue.push(neighbour);
      }
    }
  }

  return distances;
}

/** Collect all node ids within maxHops of originId. */
export function nodesWithinHops(
  originId: string,
  maxHops: number,
  adjacency: Map<string, Set<string>>,
): Set<string> {
  const distances = computeHopDistances(originId, adjacency);
  const result = new Set<string>();
  for (const [id, dist] of distances) {
    if (dist <= maxHops) result.add(id);
  }
  return result;
}

/** Get direct neighbours of a node. */
export function getNeighbours(
  nodeId: string,
  adjacency: Map<string, Set<string>>,
): Set<string> {
  return adjacency.get(nodeId) ?? new Set();
}
