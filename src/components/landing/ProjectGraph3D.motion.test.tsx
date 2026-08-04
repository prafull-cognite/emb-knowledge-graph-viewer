import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

describe('ProjectGraph3D motion', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should auto-rotate by default and stop on interaction', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });

    const cameraPosition = vi.fn();
    let tickHandler: () => void = () => undefined;
    const factory = createStubRendererFactory();
    factory.renderer.cameraPosition = cameraPosition as typeof factory.renderer.cameraPosition;
    factory.renderer.onEngineTick = (handler) => {
      tickHandler = handler;
      return factory.renderer;
    };

    render(
      <RendererFactoryProvider factory={factory}>
        <ProjectGraph3D nodes={nodes} links={[]} />
      </RendererFactoryProvider>,
    );

    tickHandler();
    expect(cameraPosition).toHaveBeenCalled();

    const graph = screen.getByTestId('project-graph-3d');
    graph.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    cameraPosition.mockClear();
    tickHandler();
    expect(cameraPosition).not.toHaveBeenCalled();
  });

  it('should not auto-rotate when prefers-reduced-motion is set', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });

    const cameraPosition = vi.fn();
    let tickHandler: () => void = () => undefined;
    const factory = createStubRendererFactory();
    factory.renderer.cameraPosition = cameraPosition as typeof factory.renderer.cameraPosition;
    factory.renderer.onEngineTick = (handler) => {
      tickHandler = handler;
      return factory.renderer;
    };

    render(
      <RendererFactoryProvider factory={factory}>
        <ProjectGraph3D nodes={nodes} links={[]} />
      </RendererFactoryProvider>,
    );

    cameraPosition.mockClear();
    tickHandler();
    expect(cameraPosition).not.toHaveBeenCalled();
  });
});
