import { describe, expect, it, vi } from 'vitest';

import { createStubRendererFactory } from './rendererFactory';
import { teardownGraph3DRenderer } from './teardown';

describe('teardownGraph3DRenderer', () => {
  it('should pause animation and dispose the renderer', () => {
    const pauseAnimation = vi.fn();
    const dispose = vi.fn();
    const factory = createStubRendererFactory({ pauseAnimation, dispose });
    const renderer = factory.create(document.createElement('div'));

    teardownGraph3DRenderer(renderer);

    expect(pauseAnimation).toHaveBeenCalledOnce();
    expect(dispose).toHaveBeenCalledOnce();
    expect(factory.disposeCalls).toBe(1);
  });

  it('should be safe when renderer is null or undefined', () => {
    teardownGraph3DRenderer(null);
    teardownGraph3DRenderer(undefined);
  });

  it('should be idempotent when called twice', () => {
    const factory = createStubRendererFactory();
    const renderer = factory.create(document.createElement('div'));

    teardownGraph3DRenderer(renderer);
    teardownGraph3DRenderer(renderer);

    expect(factory.disposeCalls).toBe(2);
  });
});
