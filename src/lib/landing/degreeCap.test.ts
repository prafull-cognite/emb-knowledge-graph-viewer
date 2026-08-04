import { describe, expect, it } from 'vitest';

import type { GraphNode } from '@/lib/graphTypes';

import { applyDegreeCap } from './degreeCap';

const nodes: GraphNode[] = [
  {
    id: 's:hub',
    space: 's',
    externalId: 'hub',
    label: 'Hub',
    viewTypes: [],
    properties: {},
    expanded: false,
  },
  {
    id: 's:a',
    space: 's',
    externalId: 'a',
    label: 'A',
    viewTypes: [],
    properties: {},
    expanded: false,
  },
  {
    id: 's:b',
    space: 's',
    externalId: 'b',
    label: 'B',
    viewTypes: [],
    properties: {},
    expanded: false,
  },
];

const links = [
  { source: 's:hub', target: 's:a' },
  { source: 's:hub', target: 's:b' },
];

describe('applyDegreeCap', () => {
  it('should return all nodes when cap is disabled', () => {
    const result = applyDegreeCap(nodes, links, null);
    expect(result.capped).toBe(false);
    expect(result.displayedCount).toBe(3);
    expect(result.totalCount).toBe(3);
    expect(result.nodes).toHaveLength(3);
  });

  it('should retain highest-degree nodes and filter links', () => {
    const result = applyDegreeCap(nodes, links, 1);
    expect(result.capped).toBe(true);
    expect(result.displayedCount).toBe(1);
    expect(result.totalCount).toBe(3);
    expect(result.nodes[0]?.id).toBe('s:hub');
    expect(result.links).toHaveLength(0);
  });
});
