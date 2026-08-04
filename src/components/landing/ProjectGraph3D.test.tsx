import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { GraphNode } from '@/lib/graphTypes';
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
];

describe('ProjectGraph3D', () => {
  it('should render with stub renderer and pass graph data', () => {
    const factory = createStubRendererFactory();
    const graphData = vi.fn().mockReturnValue(factory.renderer);
    factory.renderer.graphData = graphData as typeof factory.renderer.graphData;

    render(
      <RendererFactoryProvider factory={factory}>
        <ProjectGraph3D nodes={nodes} links={[{ source: 's:a', target: 's:b' }]} />
      </RendererFactoryProvider>,
    );

    expect(screen.getByTestId('project-graph-3d')).toBeInTheDocument();
    expect(graphData).toHaveBeenCalledWith(
      [{ id: 's:a', name: 'Asset A', val: 1 }],
      [{ source: 's:a', target: 's:b' }],
    );
  });
});
