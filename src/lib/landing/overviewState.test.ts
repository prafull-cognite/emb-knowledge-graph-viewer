import { describe, expect, it } from 'vitest';

import { deriveOverviewDisplayState } from './overviewState';

describe('deriveOverviewDisplayState', () => {
  it('should distinguish loading, empty, partial failure, and total failure', () => {
    expect(
      deriveOverviewDisplayState({
        isLoading: true,
        nodeCount: 0,
        loadError: null,
        failedModels: [],
        complete: false,
      }),
    ).toBe('loading');

    expect(
      deriveOverviewDisplayState({
        isLoading: false,
        nodeCount: 0,
        loadError: null,
        failedModels: [],
        complete: true,
      }),
    ).toBe('empty');

    expect(
      deriveOverviewDisplayState({
        isLoading: false,
        nodeCount: 5,
        loadError: 'Some data models failed to load',
        failedModels: ['dm:Bad:v1'],
        complete: true,
      }),
    ).toBe('partial-failure');

    expect(
      deriveOverviewDisplayState({
        isLoading: false,
        nodeCount: 0,
        loadError: 'Failed to load project graph',
        failedModels: [],
        complete: true,
      }),
    ).toBe('total-failure');
  });

  it('should not treat throttling retries as failure states', () => {
    expect(
      deriveOverviewDisplayState({
        isLoading: true,
        nodeCount: 12,
        loadError: null,
        failedModels: [],
        complete: false,
      }),
    ).toBe('loading');
  });
});
