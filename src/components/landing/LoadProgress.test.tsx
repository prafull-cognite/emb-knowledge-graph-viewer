import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { LoadProgress } from './LoadProgress';

describe('LoadProgress', () => {
  it('should show running count and cancel once', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();

    render(<LoadProgress nodeCount={42} isLoading={true} onCancel={onCancel} />);

    expect(screen.getByTestId('load-progress-count')).toHaveTextContent('42 nodes loaded');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('should hide when not loading', () => {
    render(<LoadProgress nodeCount={0} isLoading={false} onCancel={vi.fn()} />);
    expect(screen.queryByTestId('load-progress-count')).toBeNull();
  });
});
