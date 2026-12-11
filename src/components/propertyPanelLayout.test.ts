import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PROPERTY_PANEL_WIDTH,
  MAX_PROPERTY_PANEL_WIDTH,
  MIN_PROPERTY_PANEL_WIDTH,
  clampPropertyPanelWidth,
} from './propertyPanelLayout';

describe('clampPropertyPanelWidth', () => {
  it('returns default width unchanged', () => {
    expect(clampPropertyPanelWidth(DEFAULT_PROPERTY_PANEL_WIDTH)).toBe(360);
  });

  it('clamps below minimum', () => {
    expect(clampPropertyPanelWidth(100)).toBe(MIN_PROPERTY_PANEL_WIDTH);
  });

  it('clamps above maximum', () => {
    expect(clampPropertyPanelWidth(900)).toBe(MAX_PROPERTY_PANEL_WIDTH);
  });
});