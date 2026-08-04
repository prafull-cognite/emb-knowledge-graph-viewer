import { describe, expect, it } from 'vitest';

import { parseQueryResponse, parseSearchResponse } from './resultParser';

describe('resultParser', () => {
  it('parses query response nodes and edges', () => {
    const result = parseQueryResponse({
      items: {
        nodes: [
          {
            instanceType: 'node',
            space: 'my-space',
            externalId: 'pump-001',
            properties: {
              dm: {
                'Pump/v1': { name: 'Main Pump' },
              },
            },
          },
        ],
        edges: [
          {
            instanceType: 'edge',
            space: 'my-space',
            externalId: 'edge-001',
            startNode: { space: 'my-space', externalId: 'pump-001' },
            endNode: { space: 'my-space', externalId: 'asset-001' },
            type: { space: 'dm', externalId: 'hasAsset' },
          },
        ],
      },
    });

    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0]?.label).toBe('Main Pump');
    expect(result.edges).toHaveLength(1);
    expect(result.edges[0]?.source).toBe('my-space:pump-001');
  });

  it('parses search response as nodes only', () => {
    const result = parseSearchResponse({
      items: [
        {
          instanceType: 'node',
          space: 's',
          externalId: 'n1',
        },
      ],
    });
    expect(result.nodes).toHaveLength(1);
    expect(result.edges).toHaveLength(0);
  });
});
