import { describe, expect, it } from 'vitest';

import { mapSettingsToForceParams, linkStrengthForEdge } from './forceMapping';
import { DEFAULT_GRAPH_SETTINGS } from './types';

describe('forceMapping', () => {
  it('maps Obsidian slider values to d3-force params', () => {
    const params = mapSettingsToForceParams(DEFAULT_GRAPH_SETTINGS);
    expect(params.centerStrength).toBeCloseTo(0.025);
    expect(params.repelStrength).toBe(-360);
    expect(params.linkStrength).toBe(0.85);
    expect(params.linkDistance).toBe(280);
    expect(params.typeClusterStrength).toBe(0);
  });

  it('normalises link strength by degree', () => {
    expect(linkStrengthForEdge(1, 0, 0)).toBe(1);
    expect(linkStrengthForEdge(1, 3, 5)).toBeCloseTo(1 / 4);
  });
});
