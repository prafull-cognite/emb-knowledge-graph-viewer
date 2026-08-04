import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLandingViewModel } from './useLandingViewModel';

describe('useLandingViewModel return behaviour', () => {
  it('should not reveal when no nodes are loaded', () => {
    const { result } = renderHook(() =>
      useLandingViewModel({
        nodeCount: 0,
        isLoading: false,
        onNavigateExplorer: vi.fn(),
      }),
    );

    act(() => {
      result.current.reveal();
    });

    expect(result.current.revealed).toBe(false);
  });

  it('should reveal immediately when nodes are already loaded', () => {
    const { result } = renderHook(() =>
      useLandingViewModel({
        nodeCount: 12,
        isLoading: false,
        onNavigateExplorer: vi.fn(),
      }),
    );

    act(() => {
      result.current.reveal();
    });

    expect(result.current.revealed).toBe(true);
  });
});
