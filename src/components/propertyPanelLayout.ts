/** Default properties panel width — matches prior `w-[360px]` layout. */
export const DEFAULT_PROPERTY_PANEL_WIDTH = 360;

export const MIN_PROPERTY_PANEL_WIDTH = 220;

export const MAX_PROPERTY_PANEL_WIDTH = 520;

/** Gap between the panel edge and floating canvas controls (matches `right-4`). */
export const PROPERTY_PANEL_CANVAS_GAP_PX = 16;

export function clampPropertyPanelWidth(width: number): number {
  return Math.min(
    MAX_PROPERTY_PANEL_WIDTH,
    Math.max(MIN_PROPERTY_PANEL_WIDTH, Math.round(width)),
  );
}