import { describe, expect, it } from 'vitest';

import type { GraphEdge, GraphNode } from '@/lib/graphTypes';

import {
  computeVisibleNodeIds,
  filterNodesByLegendVisibility,
} from './visibleNodes';

const node = (
  id: string,
  viewTypes: string[] = ['Pump'],
): GraphNode => ({
  id,
  space: 's',
  externalId: id,
  label: id,
  viewTypes,
  properties: {},
  expanded: false,
});

const edge = (id: string, source: string, target: string): GraphEdge => ({
  id,
  space: 's',
  externalId: id,
  source,
  target,
  label: 'rel',
  relationType: 'directRelation',
  properties: {},
});

describe('computeVisibleNodeIds', () => {
  it('keeps origin when hide orphans is on but display edges are not loaded yet', () => {
    const nodes = [node('origin'), node('orphan')];
    const ids = computeVisibleNodeIds(
      nodes,
      [],
      { search: '', showOrphans: false, localDepth: null },
      'origin',
    );
    expect(ids).toEqual(new Set(['origin', 'orphan']));
  });

  it('hides orphan nodes when hide orphans is on and connectivity edges exist', () => {
    const nodes = [node('a'), node('b'), node('c')];
    const connectivity = [edge('e1', 'a', 'b')];
    const ids = computeVisibleNodeIds(
      nodes,
      connectivity,
      { search: '', showOrphans: false, localDepth: null },
      'a',
    );
    expect(ids).toEqual(new Set(['a', 'b']));
  });

  it('always keeps origin when hide orphans is on even if it has no edges', () => {
    const nodes = [node('origin'), node('other')];
    const connectivity = [edge('e1', 'other', 'x')];
    const ids = computeVisibleNodeIds(
      nodes,
      connectivity,
      { search: '', showOrphans: false, localDepth: null },
      'origin',
    );
    expect(ids).toEqual(new Set(['origin']));
  });

  it('uses connectivity edges when display edges are legend-filtered empty', () => {
    const nodes = [node('a'), node('b'), node('c')];
    const connectivity = [edge('e1', 'a', 'b')];
    const ids = computeVisibleNodeIds(
      nodes,
      connectivity,
      { search: '', showOrphans: false, localDepth: null },
      null,
    );
    expect(ids).toEqual(new Set(['a', 'b']));
  });
});

describe('filterNodesByLegendVisibility', () => {
  it('keeps nodes without viewTypes when some legend types are hidden', () => {
    const nodes = [node('bare', []), node('pump', ['Pump'])];
    const filtered = filterNodesByLegendVisibility(nodes, new Set(['Pump']));
    expect(filtered.map((n) => n.id)).toEqual(['bare']);
  });
});
