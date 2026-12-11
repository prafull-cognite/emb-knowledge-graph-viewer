import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLandingViewModel } from './useLandingViewModel';

type LandingProps = {
  nodeCount: number;
  isLoading: boolean;
  onNavigateExplorer: () => void;
};

describe('useLandingViewModel', () => {
  it('should reveal when nodes are loaded and not loading', () => {
    const onNavigateExplorer = vi.fn();
    const { result, rerender } = renderHook(
      (props: LandingProps) => useLandingViewModel(props),
      {
        initialProps: {
          nodeCount: 0,
          isLoading: false,
          onNavigateExplorer,
        } satisfies LandingProps,
      },
    );

    expect(result.current.canReveal).toBe(false);
    act(() => {
      result.current.reveal();
    });
    expect(result.current.revealed).toBe(false);

    rerender({
      nodeCount: 5,
      isLoading: false,
      onNavigateExplorer,
    });

    act(() => {
      result.current.reveal();
    });
    expect(result.current.revealed).toBe(true);
  });

  it('should keep reveal disabled while loading', () => {
    const { result, rerender } = renderHook(
      (props: LandingProps) => useLandingViewModel(props),
      {
        initialProps: {
          nodeCount: 10,
          isLoading: true,
          onNavigateExplorer: vi.fn(),
        } as LandingProps,
      },
    );

    expect(result.current.canReveal).toBe(false);

    rerender({
      nodeCount: 10,
      isLoading: false,
      onNavigateExplorer: vi.fn(),
    } satisfies LandingProps);

    expect(result.current.canReveal).toBe(true);
  });

  it('should navigate to the explorer', () => {
    const onNavigateExplorer = vi.fn();
    const { result } = renderHook(() =>
      useLandingViewModel({
        nodeCount: 0,
        isLoading: false,
        onNavigateExplorer,
      }),
    );

    act(() => {
      result.current.goToExplorer();
    });

    expect(onNavigateExplorer).toHaveBeenCalledOnce();
  });
});
