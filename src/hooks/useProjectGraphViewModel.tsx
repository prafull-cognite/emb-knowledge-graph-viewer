import { useCogniteSdk } from '@cognite/app-sdk/react';
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  type ReactNode,
} from 'react';

import { useProjectGraphStorage } from '@/contexts/ProjectGraphContext';
import type { DataModelInfo } from '@/lib/graphTypes';
import { resolveLinksFromNodes } from '@/lib/landing/linkResolver';
import {
  createCdfProjectGraphLoader,
  type ProjectGraphLoader,
} from '@/lib/landing/projectGraphLoader';

export type ProjectGraphViewModelDeps = {
  createLoader: typeof createCdfProjectGraphLoader;
};

const defaultDeps: ProjectGraphViewModelDeps = {
  createLoader: createCdfProjectGraphLoader,
};

export const ProjectGraphViewModelContext = createContext<ProjectGraphViewModelDeps>(defaultDeps);

export function ProjectGraphViewModelProvider({
  children,
  deps,
}: {
  children: ReactNode;
  deps?: Partial<ProjectGraphViewModelDeps>;
}) {
  const value = { ...defaultDeps, ...deps };
  return (
    <ProjectGraphViewModelContext.Provider value={value}>{children}</ProjectGraphViewModelContext.Provider>
  );
}

export function useProjectGraphViewModel() {
  const sdk = useCogniteSdk();
  const { createLoader } = useContext(ProjectGraphViewModelContext);
  const { snapshot, updateSnapshot } = useProjectGraphStorage();
  const loaderRef = useRef<ProjectGraphLoader | null>(null);

  const loadModels = useCallback(
    async (models: DataModelInfo[]) => {
      loaderRef.current?.cancel();

      if (!sdk) {
        updateSnapshot({ loadError: 'SDK not available', isLoading: false });
        return;
      }

      if (models.length === 0) {
        updateSnapshot({
          nodes: [],
          links: [],
          isLoading: false,
          loadError: null,
          progress: null,
          totalNodeCount: null,
          degreeCapApplied: false,
        });
        return;
      }

      const loader = createLoader(sdk, models);
      loaderRef.current = loader;
      updateSnapshot({ isLoading: true, loadError: null });

      try {
        const result = await loader.load((progress) => {
          updateSnapshot({ progress });
        });
        const links = resolveLinksFromNodes(result.nodes);
        const partialFailure = result.failedModels.length > 0 && result.nodes.length > 0;
        const totalFailure = result.nodes.length === 0 && result.failedModels.length > 0;

        updateSnapshot({
          nodes: result.nodes,
          links,
          isLoading: false,
          totalNodeCount: result.degreeCapApplied ? result.totalNodeCount : null,
          degreeCapApplied: result.degreeCapApplied,
          loadError: totalFailure
            ? 'Failed to load project data'
            : partialFailure
              ? 'Some data models failed to load'
              : null,
        });
      } catch (error) {
        updateSnapshot({
          isLoading: false,
          loadError: error instanceof Error ? error.message : 'Failed to load project graph',
        });
      }
    },
    [createLoader, sdk, updateSnapshot],
  );

  const cancelLoad = useCallback(() => {
    loaderRef.current?.cancel();
  }, []);

  return {
    nodes: snapshot.nodes,
    links: snapshot.links,
    progress: snapshot.progress,
    isLoading: snapshot.isLoading,
    loadError: snapshot.loadError,
    nodeCount: snapshot.nodes.length,
    totalNodeCount: snapshot.totalNodeCount,
    degreeCapApplied: snapshot.degreeCapApplied,
    loadModels,
    cancelLoad,
  };
}
