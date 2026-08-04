import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { DataModelInfo, GraphNode } from '@/lib/graphTypes';

import { GraphFilterSidebar } from './GraphFilterSidebar';

const dataModels: DataModelInfo[] = [
  {
    space: 'dm',
    externalId: 'ModelA',
    version: '1',
    name: 'Model A',
    views: [
      { space: 'v', externalId: 'Asset', version: 'v1', type: 'view' },
      { space: 'v', externalId: 'TS', version: 'v1', type: 'view' },
    ],
  },
];

const nodes: GraphNode[] = [
  {
    id: 's:1',
    space: 's',
    externalId: '1',
    label: 'One',
    viewTypes: ['Asset/v1'],
    properties: {},
    expanded: false,
  },
];

describe('GraphFilterSidebar', () => {
  it('should list models with counts and drill into views on click', async () => {
    const user = userEvent.setup();
    const onSelectModel = vi.fn();
    const onSelectView = vi.fn();
    const onClearFilters = vi.fn();
    const onToggleIsolatedNodes = vi.fn();

    const { rerender } = render(
      <GraphFilterSidebar
        dataModels={dataModels}
        nodes={nodes}
        filterModel={null}
        filterView={null}
        showIsolatedNodes={true}
        onSelectModel={onSelectModel}
        onSelectView={onSelectView}
        onClearFilters={onClearFilters}
        onToggleIsolatedNodes={onToggleIsolatedNodes}
      />,
    );

    expect(screen.getByText('Model A')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();

    await user.click(screen.getByText('Model A'));
    expect(onSelectModel).toHaveBeenCalledWith('dm/ModelA/1');

    rerender(
      <GraphFilterSidebar
        dataModels={dataModels}
        nodes={nodes}
        filterModel="dm/ModelA/1"
        filterView={null}
        showIsolatedNodes={true}
        onSelectModel={onSelectModel}
        onSelectView={onSelectView}
        onClearFilters={onClearFilters}
        onToggleIsolatedNodes={onToggleIsolatedNodes}
      />,
    );

    expect(screen.getByText('Asset/v1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onClearFilters).toHaveBeenCalledOnce();

    await user.click(screen.getByText('Hide unconnected nodes'));
    expect(onToggleIsolatedNodes).toHaveBeenCalledOnce();
  });

  it('should report empty matches explicitly', () => {
    render(
      <GraphFilterSidebar
        dataModels={dataModels}
        nodes={[]}
        filterModel="dm/ModelA/1"
        filterView={null}
        showIsolatedNodes={true}
        onSelectModel={vi.fn()}
        onSelectView={vi.fn()}
        onClearFilters={vi.fn()}
        onToggleIsolatedNodes={vi.fn()}
      />,
    );

    expect(screen.getByText('No nodes match')).toBeInTheDocument();
  });
});
