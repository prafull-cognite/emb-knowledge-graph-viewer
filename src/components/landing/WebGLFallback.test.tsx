import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { WebGLFallback } from './WebGLFallback';

describe('WebGLFallback', () => {
  it('should explain the limitation and offer explorer navigation', async () => {
    const user = userEvent.setup();
    const onOpenExplorer = vi.fn();

    render(<WebGLFallback onOpenExplorer={onOpenExplorer} />);

    expect(screen.getByTestId('webgl-fallback')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open in graph explorer' }));
    expect(onOpenExplorer).toHaveBeenCalledOnce();
  });
});
