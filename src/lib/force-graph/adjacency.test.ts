import { describe, expect, it } from 'vitest';

import { buildAdjacencyMap, nodesWithinHops } from './adjacency';

describe('adjacency', () => {
  const edges = [
    { id: 'e1', space: 's', externalId: 'e1', source: 'a', target: 'b', label: 'rel', properties: {} },
    { id: 'e2', space: 's', externalId: 'e2', source: 'b', target: 'c', label: 'rel', properties: {} },
  ];

  it('builds undirected adjacency', () => {
    const adj = buildAdjacencyMap(edges);
    expect(adj.get('a')?.has('b')).toBe(true);
    expect(adj.get('b')?.has('a')).toBe(true);
    expect(adj.get('b')?.has('c')).toBe(true);
  });

  it('filters nodes within hop distance', () => {
    const adj = buildAdjacencyMap(edges);
    const within = nodesWithinHops('a', 1, adj);
    expect(within.has('a')).toBe(true);
    expect(within.has('b')).toBe(true);
    expect(within.has('c')).toBe(false);
  });
});
