import { afterEach, describe, expect, it, vi } from 'vitest';

import { waitForElementSize } from './waitForElementSize';

function sizedElement(width: number, height: number): HTMLDivElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  document.body.appendChild(el);
  return el;
}

describe('waitForElementSize', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('should resolve immediately when element already has size', async () => {
    const el = sizedElement(400, 300);
    const size = await waitForElementSize(el, 100);
    expect(size.width).toBe(400);
    expect(size.height).toBe(300);
  });

  it('should resolve when ResizeObserver reports non-zero contentRect', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);

    class MockResizeObserver {
      private readonly callback: ResizeObserverCallback;

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }

      observe(_target: Element) {
        this.callback(
          [
            {
              contentRect: { width: 220, height: 140, x: 0, y: 0, top: 0, left: 0, bottom: 140, right: 220 },
            } as ResizeObserverEntry,
          ],
          this as unknown as ResizeObserver,
        );
      }

      disconnect() {
        // no-op
      }
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    const size = await waitForElementSize(el, 2000);
    expect(size.width).toBe(220);
    expect(size.height).toBe(140);
  });
});
