/**
 * Hook to manage Direct Relation expansion settings.
 *
 * Maintains a set of excluded property names that should be skipped
 * when traversing direct relations during node expansion.
 * Settings are persisted to localStorage.
 */

import { useState, useCallback, useMemo } from "react";

// ---------------------------------------------------------------------------
// Default exclusion list
// ---------------------------------------------------------------------------

/**
 * Properties excluded by default.
 *
 * These are CDF core data model properties inherited via CogniteAsset,
 * CogniteSourceable, CogniteVisualizable, etc. that are rarely useful
 * for graph traversal in a plant-data context.
 */
import { appConfig } from "@/lib/appConfig";

/**
 * Default excluded relations as a comma-separated string.
 * Loaded from app_config.json → `defaults.excludedRelations`.
 */
export const DEFAULT_EXCLUDED_CSV = appConfig.defaults.excludedRelations;

export const DEFAULT_EXCLUDED_RELATIONS = new Set<string>(
  DEFAULT_EXCLUDED_CSV.split(",").map((s) => s.trim()).filter(Boolean),
);

// ---------------------------------------------------------------------------
// localStorage key
// ---------------------------------------------------------------------------

const STORAGE_KEY = "cdf-graph-viewer:excludedRelations";
const INSPECT_KEY = "cdf-graph-viewer:inspectAndEnrich";

function loadFromStorage(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw) as string[];
      return new Set(arr);
    }
  } catch {
    // ignore
  }
  return new Set(DEFAULT_EXCLUDED_RELATIONS);
}

function saveToStorage(excluded: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(excluded)));
  } catch {
    // ignore
  }
}

function loadInspectSetting(): boolean {
  try {
    const raw = localStorage.getItem(INSPECT_KEY);
    if (raw !== null) return JSON.parse(raw) as boolean;
  } catch {
    // ignore
  }
  return appConfig.defaults.inspectAndEnrich; // from config
}

function saveInspectSetting(value: boolean) {
  try {
    localStorage.setItem(INSPECT_KEY, JSON.stringify(value));
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export interface UseExpansionSettingsReturn {
  /** Set of property names to exclude from direct relation expansion. */
  excludedRelations: Set<string>;
  /** Current exclusion list as a CSV string (for the text input UI). */
  excludedCsv: string;
  /** Update exclusion list from a CSV string. */
  setExcludedCsv: (csv: string) => void;
  /** Reset to defaults. */
  resetToDefaults: () => void;
  /**
   * When ON (default), expanded nodes are inspected to determine
   * their actual DM leaf view, then properties (incl. name) are
   * fetched using that view. This is needed when the targetView
   * from the View definition (e.g. CogniteAsset) is not in the
   * data model — inspect resolves the actual view (e.g. AgcAsset).
   */
  inspectAndEnrich: boolean;
  setInspectAndEnrich: (value: boolean) => void;
}

/** Parse a CSV string into a Set of trimmed, non-empty property names. */
function csvToSet(csv: string): Set<string> {
  return new Set(csv.split(",").map((s) => s.trim()).filter(Boolean));
}

/** Convert a Set to a sorted CSV string. */
function setToCsv(s: Set<string>): string {
  return Array.from(s).sort().join(", ");
}

export function useExpansionSettings(): UseExpansionSettingsReturn {
  const [excludedRelations, setExcludedState] = useState<Set<string>>(loadFromStorage);
  const [inspectAndEnrich, setInspectState] = useState<boolean>(loadInspectSetting);

  const excludedCsv = useMemo(() => setToCsv(excludedRelations), [excludedRelations]);

  const setExcludedCsv = useCallback((csv: string) => {
    const next = csvToSet(csv);
    setExcludedState(next);
    saveToStorage(next);
  }, []);

  const resetToDefaults = useCallback(() => {
    const defaults = new Set(DEFAULT_EXCLUDED_RELATIONS);
    setExcludedState(defaults);
    saveToStorage(defaults);
  }, []);

  const setInspectAndEnrich = useCallback((value: boolean) => {
    setInspectState(value);
    saveInspectSetting(value);
  }, []);

  return {
    excludedRelations,
    excludedCsv,
    setExcludedCsv,
    resetToDefaults,
    inspectAndEnrich,
    setInspectAndEnrich,
  };
}
