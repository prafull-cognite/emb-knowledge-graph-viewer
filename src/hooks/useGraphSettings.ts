/**
 * Graph settings state with localStorage persistence.
 * Structured for future syncInternalState integration via @cognite/app-sdk.
 */
import { useCallback, useState } from 'react';

import {
  DEFAULT_GRAPH_SETTINGS,
  GRAPH_SETTINGS_SCHEMA_VERSION,
  type GraphSettings,
} from '@/lib/force-graph/types';

const STORAGE_KEY = 'cdf-graph-viewer:graphSettings';

function migrateSettings(stored: Partial<GraphSettings>): GraphSettings {
  const version = stored.schemaVersion ?? 0;
  const merged = { ...DEFAULT_GRAPH_SETTINGS, ...stored };

  if (version < GRAPH_SETTINGS_SCHEMA_VERSION) {
    merged.typeClusterStrength = DEFAULT_GRAPH_SETTINGS.typeClusterStrength;
    merged.schemaVersion = GRAPH_SETTINGS_SCHEMA_VERSION;
    // v2+: reset filters that often blank the canvas after origin handoff (stale localStorage)
    if (version < 3) {
      merged.search = '';
      merged.showOrphans = true;
      merged.localDepth = null;
    }
  }

  return merged;
}

function loadSettings(): GraphSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed !== null && typeof parsed === 'object') {
        return migrateSettings(parsed as Partial<GraphSettings>);
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_GRAPH_SETTINGS };
}

function saveSettings(settings: GraphSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export interface UseGraphSettingsReturn {
  settings: GraphSettings;
  updateSettings: (patch: Partial<GraphSettings>) => void;
  resetSettings: () => void;
}

export function useGraphSettings(): UseGraphSettingsReturn {
  const [settings, setSettings] = useState<GraphSettings>(loadSettings);

  const updateSettings = useCallback((patch: Partial<GraphSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    const defaults = { ...DEFAULT_GRAPH_SETTINGS };
    setSettings(defaults);
    saveSettings(defaults);
  }, []);

  return { settings, updateSettings, resetSettings };
}
