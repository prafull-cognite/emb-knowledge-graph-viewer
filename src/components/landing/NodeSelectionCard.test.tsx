import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NodeSelectionCard } from './NodeSelectionCard';

describe('NodeSelectionCard', () => {
  it('should render label, description, type, and explorer action', async () => {
    const user = userEvent.setup();
    const onOpenInExplorer = vi.fn();
    const onDismiss = vi.fn();

    render(
      <NodeSelectionCard
        label="Pump Station"
        description="Primary feed pump for the electrolysis line"
        viewType="CogniteAsset/v1"
        onOpenInExplorer={onOpenInExplorer}
        onDismiss={onDismiss}
      />,
    );

    expect(
      screen.getByRole('region', { name: 'Selected node: Pump Station' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pump Station')).toBeInTheDocument();
    expect(
      screen.getByText('Primary feed pump for the electrolysis line'),
    ).toBeInTheDocument();
    expect(screen.getByText('CogniteAsset/v1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open in graph explorer' }));
    expect(onOpenInExplorer).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('omits the description when none is available', () => {
    render(
      <NodeSelectionCard
        label="Pump Station"
        viewType="CogniteAsset/v1"
        onOpenInExplorer={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );

    expect(screen.queryByTestId('node-selection-description')).not.toBeInTheDocument();
  });
});
