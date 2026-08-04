import { describe, expect, it, vi } from 'vitest';

import { createStubRendererFactory } from './rendererFactory';

describe('rendererFactory', () => {
  it('should expose a stub renderer without constructing WebGL', () => {
    const factory = createStubRendererFactory();
    const renderer = factory.create(document.createElement('div'));

    expect(renderer).toBe(factory.renderer);
    renderer.graphData([{ id: 'a' }], [{ source: 'a', target: 'b' }]);
    renderer.nodeColor(() => '#fff');
    renderer.pauseAnimation();
    renderer.dispose();

    expect(factory.disposeCalls).toBe(1);
  });

  it('should record dispose through the stub factory', () => {
    const onDispose = vi.fn();
    const factory = createStubRendererFactory({ dispose: onDispose });
    factory.create(document.createElement('div')).dispose();

    expect(factory.disposeCalls).toBe(1);
    expect(onDispose).toHaveBeenCalledOnce();
  });
});
