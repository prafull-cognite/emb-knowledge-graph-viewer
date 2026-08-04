import { describe, expect, it } from 'vitest';

import {
  createHighlightAnimState,
  HIGHLIGHT_FADE_OUT_MS,
  lerpFactor,
  lerpToward,
  stepHighlightAnimation,
} from './highlightAnimation';

describe('highlightAnimation', () => {
  it('lerps toward target over time', () => {
    expect(lerpToward(1, 0.12, 0.8)).toBeCloseTo(0.296, 1);
    expect(lerpToward(0.12, 0.12, 0.8)).toBe(0.12);
  });

  it('fades in faster than out', () => {
    const fadeIn = lerpFactor(16, true);
    const fadeOut = lerpFactor(16, false);
    expect(fadeIn).toBeGreaterThan(fadeOut);
  });

  it('animates highlight state until settled quickly', () => {
    const state = createHighlightAnimState();
    state.nodeAlpha.set('a', 1);

    const nodeTargets = new Map([
      ['a', { nodeAlpha: 0.12, radiusScale: 1, focusRing: 0, labelAlpha: 0.12 }],
    ]);
    const edgeTargets = new Map();

    let animating = true;
    let frames = 0;
    while (animating && frames < 20) {
      animating = stepHighlightAnimation(state, nodeTargets, edgeTargets, 16);
      frames++;
    }

    expect(state.nodeAlpha.get('a')).toBeCloseTo(0.12, 1);
    expect(animating).toBe(false);
    expect(frames * 16).toBeLessThan(HIGHLIGHT_FADE_OUT_MS * 4);
  });
});
