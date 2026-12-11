import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { LandingOverlay } from './LandingOverlay';

import type { DataModelInfo } from '@/lib/graphTypes';

const dataModels: DataModelInfo[] = [
  {
    space: 'sp_isa_manufacturing',
    externalId: 'ISA_Manufacturing',
    version: 'v1',
    views: [],
  },
  {
    space: 'sp_dm_zydus_pharma',
    externalId: 'ZydusPharmaModel',
    version: 'v2',
    views: [],
  },
];

describe('LandingOverlay', () => {
  it('should render welcome copy, model buttons, and primary action', () => {
    render(
      <LandingOverlay
        revealed={false}
        canReveal={true}
        nodeCount={12}
        maxNodes={3000}
        isLoading={false}
        loadError={null}
        atNodeCap={false}
        dataModels={dataModels}
        selectedModelKeys={['sp_isa_manufacturing/ISA_Manufacturing/v1']}
        onToggleModel={vi.fn()}
        onReveal={vi.fn()}
        onOpen2DViewer={vi.fn()}
      />,
    );

    expect(screen.getByText('Graph Viewer')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ISA_Manufacturing' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'See the knowledge graph' })).toBeEnabled();
    expect(screen.getByTestId('landing-node-count')).toHaveTextContent('12 nodes loaded of 3000');
  });

  it('should show model chips upfront and toggle on click', async () => {
    const onToggleModel = vi.fn();
    const user = userEvent.setup();
    render(
      <LandingOverlay
        revealed={false}
        canReveal={true}
        nodeCount={12}
        maxNodes={3000}
        isLoading={false}
        loadError={null}
        atNodeCap={false}
        dataModels={dataModels}
        selectedModelKeys={['sp_isa_manufacturing/ISA_Manufacturing/v1']}
        onToggleModel={onToggleModel}
        onReveal={vi.fn()}
        onOpen2DViewer={vi.fn()}
      />,
    );

    const isaButton = screen.getByRole('button', { name: 'ISA_Manufacturing' });
    expect(isaButton).toBeVisible();
    expect(isaButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'ZydusPharmaModel' }));
    expect(onToggleModel).toHaveBeenCalledWith('sp_dm_zydus_pharma/ZydusPharmaModel/v2');
  });

  it('should disable the action when no nodes are loaded', () => {
    render(
      <LandingOverlay
        revealed={false}
        canReveal={false}
        nodeCount={0}
        maxNodes={3000}
        isLoading={false}
        loadError={null}
        atNodeCap={false}
        dataModels={dataModels}
        selectedModelKeys={[]}
        onToggleModel={vi.fn()}
        onReveal={vi.fn()}
        onOpen2DViewer={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /See the knowledge graph/i })).toBeDisabled();
  });

  it('should hide when revealed', () => {
    render(
      <LandingOverlay
        revealed={true}
        canReveal={true}
        nodeCount={5}
        maxNodes={3000}
        isLoading={false}
        loadError={null}
        atNodeCap={false}
        dataModels={dataModels}
        selectedModelKeys={[]}
        onToggleModel={vi.fn()}
        onReveal={vi.fn()}
        onOpen2DViewer={vi.fn()}
      />,
    );

    expect(screen.queryByTestId('landing-overlay')).toBeNull();
  });

  it('should show a loading indicator while data models load', () => {
    render(
      <LandingOverlay
        revealed={false}
        canReveal={false}
        nodeCount={0}
        maxNodes={3000}
        isLoading={true}
        isLoadingModels={true}
        loadError={null}
        atNodeCap={false}
        dataModels={[]}
        selectedModelKeys={[]}
        onToggleModel={vi.fn()}
        onReveal={vi.fn()}
        onOpen2DViewer={vi.fn()}
      />,
    );

    expect(screen.getByText('Loading data models...')).toBeInTheDocument();
  });

  it('should show an explicit empty message when the project has no data models', () => {
    render(
      <LandingOverlay
        revealed={false}
        canReveal={false}
        nodeCount={0}
        maxNodes={3000}
        isLoading={false}
        isLoadingModels={false}
        loadError={null}
        atNodeCap={false}
        dataModels={[]}
        selectedModelKeys={[]}
        onToggleModel={vi.fn()}
        onReveal={vi.fn()}
        onOpen2DViewer={vi.fn()}
      />,
    );

    expect(screen.getByText('No data models found in this project.')).toBeInTheDocument();
  });

  it('should show a prompt to select models when none are selected', () => {
    render(
      <LandingOverlay
        revealed={false}
        canReveal={false}
        nodeCount={0}
        maxNodes={3000}
        isLoading={false}
        loadError={null}
        atNodeCap={false}
        dataModels={dataModels}
        selectedModelKeys={[]}
        onToggleModel={vi.fn()}
        onReveal={vi.fn()}
        onOpen2DViewer={vi.fn()}
      />,
    );

    expect(screen.getByText(/Pick one or more data models/i)).toBeInTheDocument();
  });

  it('should open the 2D viewer without selecting a data model', async () => {
    const onOpen2DViewer = vi.fn();
    const user = userEvent.setup();
    render(
      <LandingOverlay
        revealed={false}
        canReveal={false}
        nodeCount={0}
        maxNodes={3000}
        isLoading={false}
        loadError={null}
        atNodeCap={false}
        dataModels={dataModels}
        selectedModelKeys={[]}
        onToggleModel={vi.fn()}
        onReveal={vi.fn()}
        onOpen2DViewer={onOpen2DViewer}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Open 2D viewer' }));
    expect(onOpen2DViewer).toHaveBeenCalledOnce();
  });
});
