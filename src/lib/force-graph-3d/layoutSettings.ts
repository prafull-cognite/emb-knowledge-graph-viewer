/** Landing 3D graph layout spacing — 0 = loose outer sphere, 100 = tight cluster. */
export type LandingLayoutSpacing = number;

export const LANDING_LAYOUT_SPACING_MIN = 0;
export const LANDING_LAYOUT_SPACING_MAX = 100;
export const LANDING_LAYOUT_SPACING_DEFAULT = 50;

export interface LandingForceParams {
  linkDistance: number;
  chargeStrength: number;
  centerStrength: number;
  orphanPullStrength: number;
  cameraDistance: number;
}

const LOOSE_FORCES: LandingForceParams = {
  linkDistance: 72,
  chargeStrength: -110,
  centerStrength: 0.06,
  orphanPullStrength: 0.04,
  cameraDistance: 920,
};

const TIGHT_FORCES: LandingForceParams = {
  linkDistance: 20,
  chargeStrength: -16,
  centerStrength: 0.58,
  orphanPullStrength: 0.42,
  cameraDistance: 520,
};

function clampSpacing(spacing: number): number {
  return Math.min(
    LANDING_LAYOUT_SPACING_MAX,
    Math.max(LANDING_LAYOUT_SPACING_MIN, spacing),
  );
}

function interpolateForces(spacing: number): LandingForceParams {
  const t = clampSpacing(spacing) / LANDING_LAYOUT_SPACING_MAX;
  const mix = (loose: number, tight: number) => loose + (tight - loose) * t;
  return {
    linkDistance: mix(LOOSE_FORCES.linkDistance, TIGHT_FORCES.linkDistance),
    chargeStrength: mix(LOOSE_FORCES.chargeStrength, TIGHT_FORCES.chargeStrength),
    centerStrength: mix(LOOSE_FORCES.centerStrength, TIGHT_FORCES.centerStrength),
    orphanPullStrength: mix(LOOSE_FORCES.orphanPullStrength, TIGHT_FORCES.orphanPullStrength),
    cameraDistance: mix(LOOSE_FORCES.cameraDistance, TIGHT_FORCES.cameraDistance),
  };
}

export function landingLayoutSpacingToForces(spacing: number): LandingForceParams {
  return interpolateForces(spacing);
}

export const LANDING_LAYOUT_PRESETS = {
  loose: 0,
  normal: LANDING_LAYOUT_SPACING_DEFAULT,
  tight: LANDING_LAYOUT_SPACING_MAX,
} as const;
