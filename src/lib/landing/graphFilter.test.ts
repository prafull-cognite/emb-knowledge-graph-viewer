import { describe, expect, it } from 'vitest';

import type { DataModelInfo, GraphNode, ViewDefinition } from '@/lib/graphTypes';

import type { LandingGraphLink } from '@/lib/landing/linkResolver';

import {
  countNodesPerModel,
  countNodesPerView,
  modelKey,
  nodeIsVisibleInOverview,
  nodeMatchesFilter,
  viewTypeKey,
} from './graphFilter';

const dataModels: DataModelInfo[] = [
  {
    space: 'dm',
    externalId: 'ModelA',
    version: '1',
    views: [
      { space: 'v', externalId: 'Asset', version: 'v1', type: 'view' },
      { space: 'v', externalId: 'TS', version: 'v1', type: 'view' },
    ],
  },
  {
    space: 'dm',
    externalId: 'ModelB',
    version: '1',
    views: [{ space: 'v', externalId: 'Batch', version: 'v1', type: 'view' }],
  },
];

const views: ViewDefinition[] = [
  {
    space: 'v',
    externalId: 'Asset',
    version: 'v1',
    properties: {},
    implements: [],
    usedFor: 'node',
  },
  {
    space: 'v',
    externalId: 'TS',
    version: 'v1',
    properties: {},
    implements: [],
    usedFor: 'node',
  },
  {
    space: 'v',
    externalId: 'Batch',
    version: 'v1',
    properties: {},
    implements: [],
    usedFor: 'node',
  },
];

const nodes: GraphNode[] = [
  {
    id: 's:1',
    space: 's',
    externalId: '1',
    label: 'One',
    viewTypes: ['Asset/v1', 'TS/v1'],
    properties: {},
    expanded: false,
  },
  {
    id: 's:2',
    space: 's',
    externalId: '2',
    label: 'Two',
    viewTypes: ['Batch/v1'],
    properties: {},
    expanded: false,
  },
];

const links: LandingGraphLink[] = [{ source: 's:1', target: 's:2' }];

describe('graphFilter', () => {
  it('should count multi-view nodes toward each matching model and view', () => {
    const modelCounts = countNodesPerModel(nodes, dataModels);
    expect(modelCounts.get(modelKey(dataModels[0]))).toBe(1);
    expect(modelCounts.get(modelKey(dataModels[1]))).toBe(1);

    const viewCounts = countNodesPerView(nodes, views);
    expect(viewCounts.get(viewTypeKey(views[0]))).toBe(1);
    expect(viewCounts.get(viewTypeKey(views[1]))).toBe(1);
    expect(viewCounts.get(viewTypeKey(views[2]))).toBe(1);
  });

  it('should resolve model and view filters for multi-view nodes', () => {
    const assetNode = nodes[0];
    expect(
      nodeMatchesFilter(assetNode, modelKey(dataModels[0]), null, dataModels, views),
    ).toBe(true);
    expect(
      nodeMatchesFilter(assetNode, modelKey(dataModels[1]), null, dataModels, views),
    ).toBe(false);
    expect(
      nodeMatchesFilter(assetNode, null, viewTypeKey(views[1]), dataModels, views),
    ).toBe(true);
  });

  it('should hide isolated nodes when toggled off', () => {
    const isolated: GraphNode = {
      id: 's:3',
      space: 's',
      externalId: '3',
      label: 'Three',
      viewTypes: ['Asset/v1'],
      properties: {},
      expanded: false,
    };

    expect(
      nodeIsVisibleInOverview(isolated, {
        filterModel: null,
        filterView: null,
        showIsolatedNodes: true,
        dataModels,
        views,
        links,
      }),
    ).toBe(true);

    expect(
      nodeIsVisibleInOverview(isolated, {
        filterModel: null,
        filterView: null,
        showIsolatedNodes: false,
        dataModels,
        views,
        links,
      }),
    ).toBe(false);
  });
});
