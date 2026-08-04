import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { LandingSpacingControls } from './LandingSpacingControls';

describe('LandingSpacingControls', () => {
  it('should render spacing presets and call onSpacingChange', async () => {
    const user = userEvent.setup();
    const onSpacingChange = vi.fn();

    render(<LandingSpacingControls spacing={50} onSpacingChange={onSpacingChange} />);

    expect(screen.getByTestId('landing-spacing-controls')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tight' }));
    expect(onSpacingChange).toHaveBeenCalledWith(100);
  });
});
