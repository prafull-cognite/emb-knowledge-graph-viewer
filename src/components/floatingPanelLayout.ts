import {
  DEFAULT_PROPERTY_PANEL_WIDTH,
  clampPropertyPanelWidth,
  MAX_PROPERTY_PANEL_WIDTH,
  MIN_PROPERTY_PANEL_WIDTH,
} from '@/components/propertyPanelLayout';

export {
  DEFAULT_PROPERTY_PANEL_WIDTH,
  clampPropertyPanelWidth,
  MIN_PROPERTY_PANEL_WIDTH,
  MAX_PROPERTY_PANEL_WIDTH,
};

/** Matches Tailwind `top-3` / `left-3` / `right-3` (0.75rem). */
export const FLOATING_PANEL_EDGE_INSET_PX = 12;

/** Gap between stacked right-hand columns. */
export const FLOATING_PANEL_COLUMN_GAP_PX = 12;

export const DEFAULT_LEGEND_PANEL_WIDTH = 280;

/** Fixed width for graph settings (Tailwind `w-72`). */
export const DEFAULT_GRAPH_SETTINGS_PANEL_WIDTH = 288;

/** Space between right rails and canvas zoom toolbar. */
export const CANVAS_FLOATING_CONTROLS_GAP_PX = 16;

export type RightRailLayout = {
  propertyPanelRightPx: number;
  graphSettingsPanelRightPx: number | null;
  canvasFloatingControlsRightPx: number;
};

export function computeRightRailLayout(params: {
  propertyPanelOpen: boolean;
  propertyPanelWidth: number;
  graphSettingsOpen: boolean;
  graphSettingsWidth: number;
}): RightRailLayout {
  const inset = FLOATING_PANEL_EDGE_INSET_PX;
  const gap = FLOATING_PANEL_COLUMN_GAP_PX;
  const controlsGap = CANVAS_FLOATING_CONTROLS_GAP_PX;

  const propertyPanelRightPx = inset;

  let graphSettingsPanelRightPx: number | null = null;
  if (params.graphSettingsOpen) {
    graphSettingsPanelRightPx = params.propertyPanelOpen
      ? inset + params.propertyPanelWidth + gap
      : inset;
  }

  let occupied = 0;
  if (params.graphSettingsOpen && params.propertyPanelOpen) {
    occupied =
      inset + params.graphSettingsWidth + gap + params.propertyPanelWidth;
  } else if (params.propertyPanelOpen) {
    occupied = inset + params.propertyPanelWidth;
  } else if (params.graphSettingsOpen) {
    occupied = inset + params.graphSettingsWidth;
  }

  return {
    propertyPanelRightPx,
    graphSettingsPanelRightPx,
    canvasFloatingControlsRightPx: occupied + controlsGap,
  };
}