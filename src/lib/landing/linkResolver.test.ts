import { describe, expect, it } from 'vitest';

import type { GraphNode } from '@/lib/graphTypes';

import { countConnections, resolveLinksFromNodes } from './linkResolver';

function node(
  space: string,
  externalId: string,
  properties: Record<string, Record<string, unknown>> = {},
): GraphNode {
  return {
    id: `${space}:${externalId}`,
    space,
    externalId,
    label: externalId,
    viewTypes: [],
    properties,
    expanded: false,
  };
}

describe('resolveLinksFromNodes', () => {
  it('should resolve direct relations into links', () => {
    const nodes = [
      node('s', 'a', { 'dm/view/v1': { parent: { space: 's', externalId: 'b' } } }),
      node('s', 'b'),
    ];
    const links = resolveLinksFromNodes(nodes);
    expect(links).toEqual([{ source: 's:a', target: 's:b' }]);
  });

  it('should drop links to unloaded targets rather than inventing nodes', () => {
    const nodes = [
      node('s', 'a', { 'dm/view/v1': { parent: { space: 's', externalId: 'missing' } } }),
    ];
    expect(resolveLinksFromNodes(nodes)).toEqual([]);
  });

  it('should handle list-valued direct relations without duplicates', () => {
    const nodes = [
      node('s', 'a', {
        'dm/view/v1': {
          children: [
            { space: 's', externalId: 'b' },
            { space: 's', externalId: 'c' },
          ],
        },
      }),
      node('s', 'b'),
      node('s', 'c'),
    ];
    const links = resolveLinksFromNodes(nodes);
    expect(links).toHaveLength(2);
    expect(links).toContainEqual({ source: 's:a', target: 's:b' });
    expect(links).toContainEqual({ source: 's:a', target: 's:c' });
  });
});

describe('countConnections', () => {
  it('should count both ends of each link', () => {
    const degrees = countConnections([
      { source: 's:a', target: 's:b' },
      { source: 's:a', target: 's:c' },
    ]);
    expect(degrees.get('s:a')).toBe(2);
    expect(degrees.get('s:b')).toBe(1);
  });
});
