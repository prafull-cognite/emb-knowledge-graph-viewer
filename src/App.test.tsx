import * as appSdk from '@cognite/app-sdk/react';
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import App, { AppContent } from './App';
import { GraphSettingsProvider } from '@/contexts/GraphSettingsContext';

type CogniteSdkProviderMockProps = {
  children?: ReactNode;
  loadingFallback?: ReactNode;
  errorFallback?: ReactNode;
};

const mockUseCogniteSdk = vi.fn();
const mockCogniteSdkProvider = vi.fn(
  ({ children }: CogniteSdkProviderMockProps): ReactNode => children,
);

vi.mock('@cognite/app-sdk/react', () => ({
  CogniteSdkProvider: (props: CogniteSdkProviderMockProps) =>
    mockCogniteSdkProvider(props),
  useCogniteSdk: () => mockUseCogniteSdk(),
}));

const mockExpandNode = vi.fn();
const mockEnrichNodes = vi.fn();
const mockUseViewDefinitions = vi.fn();
const mockUseDataModels = vi.fn();

vi.mock('@/hooks/useDataModels', () => ({
  useDataModels: () => mockUseDataModels(),
}));

vi.mock('@/hooks/useViewDefinitions', () => ({
  useViewDefinitions: () => mockUseViewDefinitions(),
  getDirectRelationProperties: () => [],
  findNodeViews: () => [],
  buildEdgeTypeNameMap: () => new Map(),
  buildViewInheritanceIndex: () => ({ leafNodeViews: [] }),
}));

vi.mock('@/hooks/useGraphQuery', () => ({
  useGraphQuery: () => ({
    searchNodes: vi.fn(),
    expandNode: mockExpandNode,
    enrichNodes: mockEnrichNodes,
    followDirectRelation: vi.fn(),
    expandNHop: vi.fn(),
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/lib/landing/projectGraphLoader', () => ({
  createCdfProjectGraphLoader: () => ({
    cancel: vi.fn(),
    load: async (onProgress: (progress: unknown) => void) => {
      onProgress({
        loadedNodes: 0,
        completedModels: 0,
        totalModels: 0,
        failedModels: [],
        cancelled: false,
        complete: true,
      });
      return {
        nodes: [],
        cancelled: false,
        failedModels: [],
        totalNodeCount: 0,
        degreeCapApplied: false,
      };
    },
  }),
}));

vi.mock('@/components/GraphCanvas', () => ({
  GraphCanvas: () => <div data-testid="graph-canvas">Graph Canvas</div>,
}));

vi.mock('@/components/landing/LandingPage', () => ({
  LandingPage: () => (
    <div data-testid="landing-page">
      <h1>Graph Viewer</h1>
    </div>
  ),
}));

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseCogniteSdk.mockReturnValue({ project: 'test-project' });
    mockCogniteSdkProvider.mockImplementation(
      ({ children }: CogniteSdkProviderMockProps): ReactNode => children,
    );
    mockUseDataModels.mockReturnValue({ data: [], isLoading: false });
    mockUseViewDefinitions.mockReturnValue({ data: [], isLoading: false });
    mockExpandNode.mockResolvedValue({ nodes: [], edges: [] });
    mockEnrichNodes.mockResolvedValue({
      nodes: [
        {
          id: 's:a',
          space: 's',
          externalId: 'a',
          label: 'Pump',
          viewTypes: ['CogniteAsset/v1'],
          properties: {},
          expanded: false,
        },
      ],
    });
  });

  it('renders the 2D explorer by default', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('graph-canvas')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: '3D viewer' })).toBeInTheDocument();
    expect(screen.queryByTestId('landing-page')).not.toBeInTheDocument();
    expect(appSdk.useCogniteSdk).toBeDefined();
  });

  it('renders loading fallback', () => {
    mockCogniteSdkProvider.mockImplementation(
      ({ loadingFallback }: CogniteSdkProviderMockProps): ReactNode => loadingFallback,
    );

    render(<App />);

    expect(screen.getByText('Initializing...')).toBeInTheDocument();
  });

  it('renders error fallback', () => {
    mockCogniteSdkProvider.mockImplementation(
      ({ errorFallback }: CogniteSdkProviderMockProps): ReactNode => errorFallback,
    );

    render(<App />);

    expect(screen.getByText('SDK Error')).toBeInTheDocument();
    expect(
      screen.getByText('Failed to initialize the Cognite SDK.'),
    ).toBeInTheDocument();
  });

  it('applies initialOrigin handoff once views are available', async () => {
    mockUseDataModels.mockReturnValue({
      data: [
        {
          space: 'dm-space',
          externalId: 'MyModel',
          version: '1',
          name: 'My Model',
          views: [
            {
              space: 'view-space',
              externalId: 'CogniteAsset',
              version: 'v1',
              type: 'view',
            },
          ],
        },
      ],
      isLoading: false,
    });
    mockUseViewDefinitions.mockReturnValue({
      data: [
        {
          space: 'view-space',
          externalId: 'CogniteAsset',
          version: 'v1',
          name: 'Asset',
          properties: {},
          implements: [],
          usedFor: 'node',
        },
      ],
      isLoading: false,
    });

    render(
      <GraphSettingsProvider>
        <AppContent
          initialOrigin={{
            id: 's:a',
            space: 's',
            externalId: 'a',
            label: 'Pump',
            viewTypes: ['CogniteAsset/v1'],
            searchView: {
              space: 'view-space',
              externalId: 'CogniteAsset',
              version: 'v1',
            },
            dataModel: {
              space: 'dm-space',
              externalId: 'MyModel',
              version: '1',
            },
          }}
        />
      </GraphSettingsProvider>,
    );

    await waitFor(() => expect(mockExpandNode).toHaveBeenCalled());
    expect(screen.getByTestId('graph-canvas')).toBeInTheDocument();
  });

  it('renders explorer without initialOrigin unchanged', async () => {
    render(
      <GraphSettingsProvider>
        <AppContent />
      </GraphSettingsProvider>,
    );

    expect(screen.getByTestId('graph-canvas')).toBeInTheDocument();
    expect(mockExpandNode).not.toHaveBeenCalled();
  });
});
