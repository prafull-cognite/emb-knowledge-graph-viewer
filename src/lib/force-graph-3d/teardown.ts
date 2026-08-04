import type { Graph3DRenderer } from './rendererFactory';

/** Stop simulation, render loop, and release graphics resources (FR-036, R10). */
export function teardownGraph3DRenderer(renderer: Graph3DRenderer | null | undefined): void {
  if (!renderer) {
    return;
  }
  renderer.pauseAnimation();
  renderer.dispose();
}
