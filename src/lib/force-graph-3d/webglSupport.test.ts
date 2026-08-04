import { describe, expect, it, vi } from 'vitest';

import { isWebGLAvailable } from './webglSupport';

describe('isWebGLAvailable', () => {
  it('should return false when canvas cannot create a WebGL context', () => {
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const element = originalCreateElement(tagName);
      if (tagName === 'canvas') {
        const canvas = element as HTMLCanvasElement;
        canvas.getContext = () => null;
      }
      return element;
    });

    expect(isWebGLAvailable()).toBe(false);
  });
});
