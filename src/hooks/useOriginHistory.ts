/**
 * Hook to manage origin node history.
 *
 * Tracks which nodes have been set as "origin" (starting point for exploration).
 * Persisted in sessionStorage so it survives page refreshes within the same tab.
 */

import { useState, useCallback } from "react";
import type { OriginEntry } from "@/lib/graphTypes";

const STORAGE_KEY = "cdf-graph-viewer-origin-history";
const MAX_ENTRIES = 20;

function loadFromStorage(): OriginEntry[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as OriginEntry[];
  } catch {
    // ignore
  }
  return [];
}

function saveToStorage(entries: OriginEntry[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

export function useOriginHistory() {
  const [origins, setOrigins] = useState<OriginEntry[]>(loadFromStorage);

  const addOrigin = useCallback(
    (entry: Omit<OriginEntry, "timestamp">) => {
      setOrigins((prev) => {
        // Remove duplicate if exists
        const filtered = prev.filter((o) => o.id !== entry.id);
        const next = [
          { ...entry, timestamp: Date.now() },
          ...filtered,
        ].slice(0, MAX_ENTRIES);
        saveToStorage(next);
        return next;
      });
    },
    [],
  );

  const clearHistory = useCallback(() => {
    setOrigins([]);
    saveToStorage([]);
  }, []);

  return { origins, addOrigin, clearHistory } as const;
}
