import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { GraphFilterSidebar } from './GraphFilterSidebar';
import { LandingOverlay } from './LandingOverlay';
import { LoadProgress } from './LoadProgress';
import { OverviewStatus } from './OverviewStatus';
import { WebGLFallback } from './WebGLFallback';

describe('landing theme tokens', () => {
  it('should use theme-aware surface classes on landing components', () => {
    const { container: overlay } = render(
      <LandingOverlay
        revealed={false}
        canReveal={false}
        nodeCount={0}
        maxNodes={3000}
        isLoading={false}
        loadError={null}
        atNodeCap={false}
        dataModels={[]}
        selectedModelKeys={[]}
        onToggleModel={() => undefined}
        onReveal={() => undefined}
        onOpen2DViewer={() => undefined}
      />,
    );
    expect(overlay.querySelector('[data-testid="landing-overlay"]')).toBeTruthy();

    const { container: progress } = render(
      <LoadProgress nodeCount={0} isLoading={true} onCancel={() => undefined} />,
    );
    expect(progress.querySelector('.bg-background\\/90')).toBeTruthy();

    const { container: status } = render(
      <OverviewStatus state="empty" failedModels={[]} />,
    );
    expect(status.querySelector('.bg-card-background')).toBeTruthy();

    const { container: fallback } = render(
      <WebGLFallback onOpenExplorer={() => undefined} />,
    );
    expect(fallback.querySelector('.bg-background')).toBeTruthy();

    const { container: sidebar } = render(
      <GraphFilterSidebar
        dataModels={[]}
        nodes={[]}
        filterModel={null}
        filterView={null}
        showIsolatedNodes={true}
        onSelectModel={() => undefined}
        onSelectView={() => undefined}
        onClearFilters={() => undefined}
        onToggleIsolatedNodes={() => undefined}
      />,
    );
    expect(sidebar.querySelector('[data-testid="graph-filter-sidebar"]')).toBeTruthy();
  });
});
