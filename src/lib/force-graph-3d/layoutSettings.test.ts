import { describe, expect, it } from 'vitest';

import {
  landingLayoutSpacingToForces,
  LANDING_LAYOUT_PRESETS,
  LANDING_LAYOUT_SPACING_DEFAULT,
} from './layoutSettings';

describe('landingLayoutSpacingToForces', () => {
  it('should produce looser forces at spacing 0', () => {
    const loose = landingLayoutSpacingToForces(LANDING_LAYOUT_PRESETS.loose);
    const normal = landingLayoutSpacingToForces(LANDING_LAYOUT_SPACING_DEFAULT);

    expect(loose.linkDistance).toBeGreaterThan(normal.linkDistance);
    expect(loose.chargeStrength).toBeLessThan(normal.chargeStrength);
    expect(loose.orphanPullStrength).toBeLessThan(normal.orphanPullStrength);
    expect(loose.cameraDistance).toBeGreaterThan(normal.cameraDistance);
  });

  it('should produce tighter forces at spacing 100', () => {
    const tight = landingLayoutSpacingToForces(LANDING_LAYOUT_PRESETS.tight);
    const normal = landingLayoutSpacingToForces(LANDING_LAYOUT_SPACING_DEFAULT);

    expect(tight.linkDistance).toBeLessThan(normal.linkDistance);
    expect(tight.chargeStrength).toBeGreaterThan(normal.chargeStrength);
    expect(tight.orphanPullStrength).toBeGreaterThan(normal.orphanPullStrength);
    expect(tight.cameraDistance).toBeLessThan(normal.cameraDistance);
  });
});
