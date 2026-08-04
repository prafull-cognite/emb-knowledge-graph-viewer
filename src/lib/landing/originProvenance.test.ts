import { describe, expect, it } from 'vitest';

import type { DataModelInfo, GraphNode } from '@/lib/graphTypes';

import {
  resolveOriginProvenance,
  viewRefKey,
  viewRefMatchesType,
} from './originProvenance';

const dataModels: DataModelInfo[] = [
  {
    space: 'dm-space',
    externalId: 'ISA_Manufacturing',
    version: '1',
    name: 'ISA',
    views: [
      {
        space: 'view-space',
        externalId: 'ISATimeSeries',
        version: 'v1',
        type: 'view',
      },
      {
        space: 'view-space',
        externalId: 'CogniteTimeSeries',
        version: 'v1',
        type: 'view',
      },
    ],
  },
  {
    space: 'dm-space',
    externalId: 'ZydusPharmaModel',
    version: '1',
    name: 'Zydus',
    views: [
      {
        space: 'view-space',
        externalId: 'Batch',
        version: 'v1',
        type: 'view',
      },
    ],
  },
];

const node: GraphNode = {
  id: 'inst:ts-1',
  space: 'inst',
  externalId: 'ts-1',
  label: 'Flow Tag',
  viewTypes: ['ISATimeSeries/v1'],
  properties: {},
  expanded: false,
  loaderDataModel: {
    space: 'dm-space',
    externalId: 'ISA_Manufacturing',
    version: '1',
    name: 'ISA',
  },
  loaderView: {
    space: 'view-space',
    externalId: 'ISATimeSeries',
    version: 'v1',
  },
};

describe('originProvenance', () => {
  it('should prefer loader provenance over ambiguous view types', () => {
    const provenance = resolveOriginProvenance(node, dataModels);

    expect(provenance.dataModel?.externalId).toBe('ISA_Manufacturing');
    expect(provenance.searchView?.externalId).toBe('ISATimeSeries');
  });

  it('should match view types with space-qualified keys', () => {
    expect(
      viewRefMatchesType(
        { space: 'view-space', externalId: 'Batch', version: 'v1' },
        'view-space/Batch/v1',
      ),
    ).toBe(true);
  });

  it('should resolve preferred landing filter model and view when loader provenance is absent', () => {
    const bareNode: GraphNode = {
      ...node,
      loaderDataModel: undefined,
      loaderView: undefined,
    };
    const provenance = resolveOriginProvenance(bareNode, dataModels, {
      preferModelKey: viewRefKey(dataModels[1]),
      preferViewKey: viewRefKey(dataModels[1].views[0]),
    });

    expect(provenance.dataModel?.externalId).toBe('ZydusPharmaModel');
    expect(provenance.searchView?.externalId).toBe('Batch');
  });
});
