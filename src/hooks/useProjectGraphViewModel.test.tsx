import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ProjectGraphProvider } from '@/contexts/ProjectGraphContext';
import type { DataModelInfo } from '@/lib/graphTypes';
import type { ProjectGraphLoadProgress } from '@/lib/landing/projectGraphLoader';

import {
  ProjectGraphViewModelProvider,
  useProjectGraphViewModel,
} from './useProjectGraphViewModel';

const testModels: DataModelInfo[] = [
  {
    space: 'dm',
    externalId: 'ModelA',
    version: 'v1',
    views: [],
  },
];

vi.mock('@cognite/app-sdk/react', () => ({
  useCogniteSdk: () => ({ project: 'test-project' }),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <ProjectGraphProvider>
      <ProjectGraphViewModelProvider
        deps={{
          createLoader: () => ({
            cancel: vi.fn(),
            load: async (onProgress) => {
              const progress: ProjectGraphLoadProgress = {
                loadedNodes: 2,
                completedModels: 1,
                totalModels: 1,
                failedModels: [],
                excludedModels: [],
                cancelled: false,
                complete: true,
              };
              onProgress(progress);
              return {
                nodes: [
                  {
                    id: 's:n1',
                    space: 's',
                    externalId: 'n1',
                    label: 'One',
                    viewTypes: [],
                    properties: {},
                    expanded: false,
                  },
                ],
                cancelled: false,
                failedModels: [],
                totalNodeCount: 1,
                degreeCapApplied: false,
              };
            },
          }),
        }}
      >
        {children}
      </ProjectGraphViewModelProvider>
    </ProjectGraphProvider>
  );
}

function createCancelWrapper(cancelFn: () => void) {
  return function cancelWrapper({ children }: { children: ReactNode }) {
    return (
      <ProjectGraphProvider>
        <ProjectGraphViewModelProvider
          deps={{
            createLoader: () => ({
              cancel: cancelFn,
              load: async (onProgress) => {
                onProgress({
                  loadedNodes: 1,
                  completedModels: 0,
                  totalModels: 2,
                  failedModels: [],
                  excludedModels: [],
                  cancelled: false,
                  complete: false,
                });
                return {
                  nodes: [],
                  cancelled: true,
                  failedModels: [],
                  totalNodeCount: 0,
                  degreeCapApplied: false,
                };
              },
            }),
          }}
        >
          {children}
        </ProjectGraphViewModelProvider>
      </ProjectGraphProvider>
    );
  };
}

describe('useProjectGraphViewModel', () => {
  it('should load selected models and report success', async () => {
    const { result } = renderHook(() => useProjectGraphViewModel(), { wrapper });

    await act(async () => {
      await result.current.loadModels(testModels);
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.nodeCount).toBe(1);
    expect(result.current.progress?.complete).toBe(true);
    expect(result.current.loadError).toBeNull();
  });

  it('should call cancel on the active loader', async () => {
    const cancel = vi.fn();
    const { result } = renderHook(() => useProjectGraphViewModel(), {
      wrapper: createCancelWrapper(cancel),
    });

    await act(async () => {
      await result.current.loadModels(testModels);
    });

    result.current.cancelLoad();
    expect(cancel).toHaveBeenCalledOnce();
  });
});
