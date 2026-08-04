import { describe, expect, it } from 'vitest';

import type { GraphNode } from '@/lib/graphTypes';

import { resolveNodeColor, computeNodeRadius, buildDegreeMap, linkDistanceForEndpoints } from './nodeMetrics';

describe('nodeMetrics', () => {
  const node: GraphNode = {
    id: 's:Pump-001',
    space: 's',
    externalId: 'Pump-001',
    label: 'Main Pump',
    viewTypes: ['Pump/v1'],
    properties: {},
  };

  it('resolves colour from view type when no groups match', () => {
    const color = resolveNodeColor(node, []);
    expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it('resolves colour from matching group query', () => {
    const color = resolveNodeColor(node, [{ query: 'Pump', color: '#FF0000' }]);
    expect(color).toBe('#FF0000');
  });

  it('scales radius with degree', () => {
    expect(computeNodeRadius(0, false, 1)).toBeLessThan(computeNodeRadius(10, false, 1));
  });

  it('builds degree map from edges', () => {
    const nodeIds = new Set(['a', 'b', 'c']);
    const degrees = buildDegreeMap(nodeIds, [
      { id: 'e1', space: 's', externalId: 'e1', source: 'a', target: 'b', label: 'rel', properties: {} },
      { id: 'e2', space: 's', externalId: 'e2', source: 'b', target: 'c', label: 'rel', properties: {} },
    ]);
    expect(degrees.get('a')).toBe(1);
    expect(degrees.get('b')).toBe(2);
    expect(degrees.get('c')).toBe(1);
  });

  it('link distance increases monotonically with slider value', () => {
    const src = 90;
    const tgt = 95;
    const d100 = linkDistanceForEndpoints(100, src, tgt);
    const d200 = linkDistanceForEndpoints(200, src, tgt);
    const d280 = linkDistanceForEndpoints(280, src, tgt);
    const d400 = linkDistanceForEndpoints(400, src, tgt);
    expect(d100).toBeLessThan(d200);
    expect(d200).toBeLessThan(d280);
    expect(d280).toBeLessThan(d400);
    expect(d100).toBe(100);
    expect(d400).toBe(400);
  });
});
