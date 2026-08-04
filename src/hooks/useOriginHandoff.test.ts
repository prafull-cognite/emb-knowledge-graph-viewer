import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { DataModelInfo, GraphNode, OriginEntry, ViewDefinition } from '@/lib/graphTypes';

import { landingNodeToOriginEntry, useOriginHandoff } from './useOriginHandoff';

const dataModels: DataModelInfo[] = [
  {
    space: 'dm-space',
    externalId: 'MyModel',
    version: '1',
    name: 'My Model',
    views: [
      {
        space: 'view-space',
        externalId: 'CogniteAsset',
        version: 'v1',
        type: 'view',
      },
    ],
  },
];

const views: ViewDefinition[] = [
  {
    space: 'view-space',
    externalId: 'CogniteAsset',
    version: 'v1',
    name: 'Asset',
    properties: {},
    implements: [],
    usedFor: 'node',
  },
];

const node: GraphNode = {
  id: 'inst-space:asset-1',
  space: 'inst-space',
  externalId: 'asset-1',
  label: 'Pump Station',
  viewTypes: ['CogniteAsset/v1'],
  properties: {},
  expanded: false,
};

describe('landingNodeToOriginEntry', () => {
  it('should resolve model and view from node view types', () => {
    const entry = landingNodeToOriginEntry(node, dataModels, { views });

    expect(entry.label).toBe('Pump Station');
    expect(entry.viewTypes).toEqual(['CogniteAsset/v1']);
    expect(entry.dataModel?.externalId).toBe('MyModel');
    expect(entry.searchView?.externalId).toBe('CogniteAsset');
  });
});

describe(useOriginHandoff.name, () => {
  it('should defer handoff until views are loaded (R4 regression)', async () => {
    const onApplyOrigin = vi.fn<(entry: OriginEntry) => Promise<void>>(async () => undefined);
    const onRestoreModel = vi.fn();
    const initialOrigin = landingNodeToOriginEntry(node, dataModels, { views: [] });

    type HandoffRenderProps = {
      views: ViewDefinition[];
      isLoadingViews: boolean;
      selectedModel: DataModelInfo | null;
    };

    const { rerender } = renderHook(
      (props: HandoffRenderProps) =>
        useOriginHandoff({
          initialOrigin,
          dataModels,
          views: props.views,
          isLoadingViews: props.isLoadingViews,
          selectedModel: props.selectedModel,
          onRestoreModel,
          onApplyOrigin,
        }),
      {
        initialProps: {
          views: [],
          isLoadingViews: true,
          selectedModel: null,
        } as HandoffRenderProps,
      },
    );

    expect(onApplyOrigin).not.toHaveBeenCalled();

    rerender({
      views,
      isLoadingViews: false,
      selectedModel: dataModels[0],
    } satisfies HandoffRenderProps);

    await waitFor(() => expect(onApplyOrigin).toHaveBeenCalledOnce());

    const applied = onApplyOrigin.mock.calls[0]?.[0];
    expect(applied).toBeDefined();
    if (!applied) {
      throw new Error('expected origin handoff to be applied');
    }
    expect(applied.label).toBe('Pump Station');
    expect(applied.viewTypes).toEqual(['CogniteAsset/v1']);
    expect(applied.searchView?.externalId).toBe('CogniteAsset');
  });
});
