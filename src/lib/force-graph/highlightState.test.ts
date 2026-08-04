import { describe, expect, it } from 'vitest';

import {
  edgeWidthScaleForEmphasis,
  emphasisAlpha,
  nodeDisplayAlpha,
  nodeEmphasis,
  radiusScaleForEmphasis,
  resolveEdgeEmphasis,
  showFocusRing,
} from './highlightState';

describe('highlightState', () => {
  it('returns selected for selected node', () => {
    expect(
      nodeEmphasis('a', { selectedId: 'a', hoveredId: null, neighbours: new Set(['b']) }),
    ).toBe('selected');
  });

  it('returns hovered when only hovering', () => {
    expect(
      nodeEmphasis('b', { selectedId: null, hoveredId: 'b', neighbours: new Set(['a']) }),
    ).toBe('hovered');
  });

  it('dims non-neighbours when something is active', () => {
    expect(
      nodeEmphasis('c', { selectedId: 'a', hoveredId: null, neighbours: new Set(['b']) }),
    ).toBe('dimmed');
  });

  it('returns low alpha for dimmed emphasis', () => {
    expect(emphasisAlpha('dimmed')).toBe(0.12);
    expect(nodeDisplayAlpha('dimmed')).toBe(0.12);
    expect(emphasisAlpha('selected')).toBe(1);
  });

  it('scales focal node and shows focus ring', () => {
    expect(radiusScaleForEmphasis('hovered')).toBe(1.2);
    expect(radiusScaleForEmphasis('connected')).toBe(1);
    expect(showFocusRing('hovered')).toBe(true);
    expect(showFocusRing('connected')).toBe(false);
  });

  it('highlights spokes from active node', () => {
    expect(
      resolveEdgeEmphasis('a', 'b', 'a', 'selected', 'connected'),
    ).toBe('selected');
    expect(
      resolveEdgeEmphasis('a', 'b', 'a', 'hovered', 'connected'),
    ).toBe('hovered');
    expect(
      resolveEdgeEmphasis('b', 'c', 'a', 'connected', 'connected'),
    ).toBe('dimmed');
    expect(
      resolveEdgeEmphasis('x', 'y', null, 'normal', 'normal'),
    ).toBe('normal');
  });

  it('boosts width for focal spokes', () => {
    expect(edgeWidthScaleForEmphasis('hovered')).toBe(1.5);
    expect(edgeWidthScaleForEmphasis('dimmed')).toBe(1);
  });
});
