import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FloatingSidePanel } from './FloatingSidePanel';

describe(FloatingSidePanel.name, () => {
  it('renders the panel title and scrollable body', () => {
    render(
      <FloatingSidePanel side="left" title="Legend" widthPx={280}>
        <p>Node types</p>
      </FloatingSidePanel>,
    );

    expect(screen.getByRole('heading', { name: 'Legend' })).toBeInTheDocument();
    expect(screen.getByText('Node types')).toBeInTheDocument();
  });
});