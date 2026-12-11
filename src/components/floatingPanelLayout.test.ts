import { describe, expect, it } from 'vitest';

import {
  DEFAULT_GRAPH_SETTINGS_PANEL_WIDTH,
  DEFAULT_PROPERTY_PANEL_WIDTH,
  FLOATING_PANEL_COLUMN_GAP_PX,
  FLOATING_PANEL_EDGE_INSET_PX,
  CANVAS_FLOATING_CONTROLS_GAP_PX,
  computeRightRailLayout,
} from './floatingPanelLayout';

describe(computeRightRailLayout.name, () => {
  it('places only the property panel on the right edge when settings are closed', () => {
    const layout = computeRightRailLayout({
      propertyPanelOpen: true,
      propertyPanelWidth: DEFAULT_PROPERTY_PANEL_WIDTH,
      graphSettingsOpen: false,
      graphSettingsWidth: DEFAULT_GRAPH_SETTINGS_PANEL_WIDTH,
    });

    expect(layout.propertyPanelRightPx).toBe(FLOATING_PANEL_EDGE_INSET_PX);
    expect(layout.graphSettingsPanelRightPx).toBeNull();
    expect(layout.canvasFloatingControlsRightPx).toBe(
      FLOATING_PANEL_EDGE_INSET_PX +
        DEFAULT_PROPERTY_PANEL_WIDTH +
        CANVAS_FLOATING_CONTROLS_GAP_PX,
    );
  });

  it('offsets canvas controls when no right panels are open', () => {
    const layout = computeRightRailLayout({
      propertyPanelOpen: false,
      propertyPanelWidth: DEFAULT_PROPERTY_PANEL_WIDTH,
      graphSettingsOpen: false,
      graphSettingsWidth: DEFAULT_GRAPH_SETTINGS_PANEL_WIDTH,
    });

    expect(layout.canvasFloatingControlsRightPx).toBe(CANVAS_FLOATING_CONTROLS_GAP_PX);
  });

  it('stacks graph settings to the left of properties when both are open', () => {
    const layout = computeRightRailLayout({
      propertyPanelOpen: true,
      propertyPanelWidth: DEFAULT_PROPERTY_PANEL_WIDTH,
      graphSettingsOpen: true,
      graphSettingsWidth: DEFAULT_GRAPH_SETTINGS_PANEL_WIDTH,
    });

    expect(layout.graphSettingsPanelRightPx).toBe(
      FLOATING_PANEL_EDGE_INSET_PX +
        DEFAULT_PROPERTY_PANEL_WIDTH +
        FLOATING_PANEL_COLUMN_GAP_PX,
    );
    expect(layout.canvasFloatingControlsRightPx).toBe(
      FLOATING_PANEL_EDGE_INSET_PX +
        DEFAULT_GRAPH_SETTINGS_PANEL_WIDTH +
        FLOATING_PANEL_COLUMN_GAP_PX +
        DEFAULT_PROPERTY_PANEL_WIDTH +
        CANVAS_FLOATING_CONTROLS_GAP_PX,
    );
  });
});