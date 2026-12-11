import { useCallback, useMemo, useState } from 'react';

import {
  LANDING_LAYOUT_SPACING_DEFAULT,
  LANDING_LAYOUT_SPACING_MAX,
  LANDING_LAYOUT_SPACING_MIN,
} from '@/lib/force-graph-3d/layoutSettings';

export type AppPage = 'landing' | 'explorer';

export interface AppPageState {
  page: AppPage;
  filterModel: string | null;
  filterView: string | null;
  selectedNodeId: string | null;
  showIsolatedNodes: boolean;
  /** Landing 3D layout spacing — 0 loose, 100 tight. */
  landingLayoutSpacing: number;
}

export interface HostPageStateApi {
  syncInternalState: (state: string) => Promise<void>;
}

const DEFAULT_STATE: AppPageState = {
  page: 'explorer',
  filterModel: null,
  filterView: null,
  selectedNodeId: null,
  showIsolatedNodes: true,
  landingLayoutSpacing: LANDING_LAYOUT_SPACING_DEFAULT,
};

function parseLandingLayoutSpacing(value: unknown): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return LANDING_LAYOUT_SPACING_DEFAULT;
  }
  return Math.min(LANDING_LAYOUT_SPACING_MAX, Math.max(LANDING_LAYOUT_SPACING_MIN, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAppPage(value: unknown): value is AppPage {
  return value === 'landing' || value === 'explorer';
}

export function parseAppPageState(json: string | undefined): AppPageState {
  if (!json) {
    return { ...DEFAULT_STATE };
  }
  try {
    const parsed: unknown = JSON.parse(json);
    if (!isRecord(parsed)) {
      return { ...DEFAULT_STATE };
    }
    return {
      page: isAppPage(parsed.page) ? parsed.page : DEFAULT_STATE.page,
      filterModel: typeof parsed.filterModel === 'string' ? parsed.filterModel : null,
      filterView: typeof parsed.filterView === 'string' ? parsed.filterView : null,
      selectedNodeId: typeof parsed.selectedNodeId === 'string' ? parsed.selectedNodeId : null,
      showIsolatedNodes:
        typeof parsed.showIsolatedNodes === 'boolean'
          ? parsed.showIsolatedNodes
          : DEFAULT_STATE.showIsolatedNodes,
      landingLayoutSpacing: parseLandingLayoutSpacing(parsed.landingLayoutSpacing),
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function usePageState(
  api: HostPageStateApi | null,
  initialStateJson: string | undefined,
): {
  state: AppPageState;
  setPageState: (next: AppPageState) => Promise<void>;
} {
  const seeded = useMemo(() => parseAppPageState(initialStateJson), [initialStateJson]);
  const [state, setState] = useState<AppPageState>(seeded);

  const setPageState = useCallback(
    async (next: AppPageState) => {
      setState(next);
      if (api) {
        await api.syncInternalState(JSON.stringify(next));
      }
    },
    [api],
  );

  return { state, setPageState };
}
