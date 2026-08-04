import { describe, expect, it } from 'vitest';

import type { GraphNode } from '@/lib/graphTypes';

import { createForceLayoutEngine } from './forceSimulation';

describe('forceSimulation', () => {
  const nodes: GraphNode[] = [
    { id: 'a', space: 's', externalId: 'a', label: 'A', viewTypes: [], properties: {} },
    { id: 'b', space: 's', externalId: 'b', label: 'B', viewTypes: [], properties: {} },
  ];

  it('produces positions after tick', () => {
    const engine = createForceLayoutEngine();
    const positions: Array<{ id: string; x: number; y: number }> = [];

    engine.onTick((simNodes) => {
      positions.push(...simNodes.map((n) => ({ id: n.id, x: n.x, y: n.y })));
    });

    engine.setGraph(nodes, [
      { id: 'e1', space: 's', externalId: 'e1', source: 'a', target: 'b', label: 'rel', properties: {} },
    ]);

    engine.reheat(0.5);

    const final = engine.getNodePositions();
    expect(final.size).toBe(2);
    expect(final.has('a')).toBe(true);
    expect(final.has('b')).toBe(true);

    engine.dispose();
  });
});
