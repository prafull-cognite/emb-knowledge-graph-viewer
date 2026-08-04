import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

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

describe('ProjectGraph3D teardown', () => {
  it('should dispose renderer exactly once on unmount', () => {
    const factory = createStubRendererFactory();

    const { unmount } = render(
      <RendererFactoryProvider factory={factory}>
        <ProjectGraph3D nodes={nodes} links={[]} />
      </RendererFactoryProvider>,
    );

    expect(screen.getByTestId('project-graph-3d')).toBeInTheDocument();
    unmount();
    expect(factory.disposeCalls).toBe(1);
  });
});
