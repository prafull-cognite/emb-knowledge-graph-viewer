import { describe, expect, it } from 'vitest';

import type { GraphNode } from '@/lib/graphTypes';
import { getNodeDescription } from '@/lib/landing/nodeDetails';

function makeNode(properties: GraphNode['properties']): GraphNode {
  return {
    id: 's:a',
    space: 's',
    externalId: 'a',
    label: 'A',
    viewTypes: ['CogniteAsset/v1'],
    properties,
  };
}

describe('getNodeDescription', () => {
  it('returns a trimmed description from the first view that has one', () => {
    const node = makeNode({
      'cdf_cdm/CogniteAsset/v1': { description: '  Primary feed pump  ' },
    });

    expect(getNodeDescription(node)).toBe('Primary feed pump');
  });

  it('skips views with a blank or missing description', () => {
    const node = makeNode({
      'cdf_cdm/CogniteAsset/v1': { description: '   ' },
      'agccdm/AgcAsset/v1': { description: 'Backup pump' },
    });

    expect(getNodeDescription(node)).toBe('Backup pump');
  });

  it('returns undefined when no view has a description', () => {
    const node = makeNode({ 'cdf_cdm/CogniteAsset/v1': { name: 'A' } });

    expect(getNodeDescription(node)).toBeUndefined();
  });
});
