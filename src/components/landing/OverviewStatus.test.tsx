import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { OverviewStatus } from './OverviewStatus';

describe('OverviewStatus', () => {
  it('should render empty, partial failure, and total failure messages', () => {
    const { rerender } = render(
      <OverviewStatus state="empty" failedModels={[]} />,
    );
    expect(screen.getByTestId('overview-status')).toHaveAttribute('data-state', 'empty');

    rerender(<OverviewStatus state="partial-failure" failedModels={['dm:Bad:v1']} />);
    expect(screen.getByText(/Loaded with errors/)).toBeInTheDocument();

    rerender(<OverviewStatus state="total-failure" failedModels={[]} />);
    expect(screen.getByText(/Couldn't load the project overview/)).toBeInTheDocument();
  });

  it('should hide for ready and loading states', () => {
    const { rerender } = render(<OverviewStatus state="ready" failedModels={[]} />);
    expect(screen.queryByTestId('overview-status')).not.toBeInTheDocument();

    rerender(<OverviewStatus state="loading" failedModels={[]} />);
    expect(screen.queryByTestId('overview-status')).not.toBeInTheDocument();
  });
});
