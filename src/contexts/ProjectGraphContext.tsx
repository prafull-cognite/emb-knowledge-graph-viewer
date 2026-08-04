import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { GraphNode } from '@/lib/graphTypes';

import type { LandingGraphLink } from '@/lib/landing/linkResolver';
import type { ProjectGraphLoadProgress } from '@/lib/landing/projectGraphLoader';

export interface ProjectGraphSnapshot {
  nodes: GraphNode[];
  links: LandingGraphLink[];
  progress: ProjectGraphLoadProgress | null;
  loadError: string | null;
  isLoading: boolean;
  selectedNodeId: string | null;
  totalNodeCount: number | null;
  degreeCapApplied: boolean;
}

const EMPTY_SNAPSHOT: ProjectGraphSnapshot = {
  nodes: [],
  links: [],
  progress: null,
  loadError: null,
  isLoading: false,
  selectedNodeId: null,
  totalNodeCount: null,
  degreeCapApplied: false,
};

export interface ProjectGraphStorage {
  snapshot: ProjectGraphSnapshot;
  updateSnapshot: (patch: Partial<ProjectGraphSnapshot>) => void;
  resetSnapshot: () => void;
  setSelectedNodeId: (nodeId: string | null) => void;
}

const ProjectGraphContext = createContext<ProjectGraphStorage | null>(null);

export function ProjectGraphProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<ProjectGraphSnapshot>(EMPTY_SNAPSHOT);

  const updateSnapshot = useCallback((patch: Partial<ProjectGraphSnapshot>) => {
    setSnapshot((current) => ({ ...current, ...patch }));
  }, []);

  const resetSnapshot = useCallback(() => {
    setSnapshot(EMPTY_SNAPSHOT);
  }, []);

  const setSelectedNodeId = useCallback((nodeId: string | null) => {
    setSnapshot((current) => ({ ...current, selectedNodeId: nodeId }));
  }, []);

  const value = useMemo(
    () => ({
      snapshot,
      updateSnapshot,
      resetSnapshot,
      setSelectedNodeId,
    }),
    [snapshot, updateSnapshot, resetSnapshot, setSelectedNodeId],
  );

  return <ProjectGraphContext.Provider value={value}>{children}</ProjectGraphContext.Provider>;
}

export function useProjectGraphStorage(): ProjectGraphStorage {
  const context = useContext(ProjectGraphContext);
  if (!context) {
    throw new Error('useProjectGraphStorage must be used within ProjectGraphProvider');
  }
  return context;
}
