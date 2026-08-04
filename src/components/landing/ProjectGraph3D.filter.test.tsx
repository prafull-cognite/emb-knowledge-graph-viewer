import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { DataModelInfo, GraphNode } from '@/lib/graphTypes';
import { createStubRendererFactory } from '@/lib/force-graph-3d/rendererFactory';

import { ProjectGraph3D, RendererFactoryProvider } from './ProjectGraph3D';

const nodes: GraphNode[] = [
  {
    id: 's:a',
    space: 's',
    externalId: 'a',
    label: 'Asset A',
    viewTypes: ['CogniteAsset/v1'],
    properties: {},
    expanded: false,
  },
  {
    id: 's:b',
    space: 's',
    externalId: 'b',
    label: 'Batch B',
    viewTypes: ['Batch/v1'],
    properties: {},
    expanded: false,
  },
];

const dataModels: DataModelInfo[] = [
  {
    space: 'dm',
    externalId: 'ModelA',
    version: '1',
    views: [
      { space: 'v', externalId: 'CogniteAsset', version: 'v1', type: 'view' },
      { space: 'v', externalId: 'Batch', version: 'v1', type: 'view' },
    ],
  },
];

const links = [{ source: 's:a', target: 's:b' }];

describe('ProjectGraph3D filter', () => {
  it('should not call graphData again when only the filter changes', () => {
    const graphData = vi.fn().mockReturnValue(createStubRendererFactory().renderer);
    const factory = createStubRendererFactory();
    factory.renderer.graphData = graphData as typeof factory.renderer.graphData;

    const { rerender } = render(
      <RendererFactoryProvider factory={factory}>
        <ProjectGraph3D
          nodes={nodes}
          links={links}
          filterModel={null}
          filterView={null}
          filterDataModels={dataModels}
        />
      </RendererFactoryProvider>,
    );

    expect(graphData).toHaveBeenCalledTimes(1);
    const callsBeforeFilter = graphData.mock.calls.length;

    rerender(
      <RendererFactoryProvider factory={factory}>
        <ProjectGraph3D
          nodes={nodes}
          links={links}
          filterModel="dm/ModelA/1"
          filterView="CogniteAsset/v1"
          filterDataModels={dataModels}
          filterViews={[
            {
              space: 'v',
              externalId: 'CogniteAsset',
              version: 'v1',
              properties: {},
              implements: [],
              usedFor: 'node',
            },
          ]}
        />
      </RendererFactoryProvider>,
    );

    expect(graphData.mock.calls.length).toBe(callsBeforeFilter);
  });
});
