import { createContext, useContext, type ReactNode } from 'react';

import {
  useGraphSettings,
  type UseGraphSettingsReturn,
} from '@/hooks/useGraphSettings';

const GraphSettingsContext = createContext<UseGraphSettingsReturn | null>(null);

export function GraphSettingsProvider({ children }: { children: ReactNode }) {
  const value = useGraphSettings();
  return (
    <GraphSettingsContext.Provider value={value}>
      {children}
    </GraphSettingsContext.Provider>
  );
}

export function useGraphSettingsContext(): UseGraphSettingsReturn {
  const ctx = useContext(GraphSettingsContext);
  if (!ctx) {
    throw new Error('useGraphSettingsContext must be used within GraphSettingsProvider');
  }
  return ctx;
}
