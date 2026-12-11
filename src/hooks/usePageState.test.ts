import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { parseAppPageState, usePageState } from './usePageState';

describe('parseAppPageState', () => {
  it('should return defaults for missing or invalid JSON', () => {
    expect(parseAppPageState(undefined).page).toBe('explorer');
    expect(parseAppPageState('not-json').page).toBe('explorer');
    expect(parseAppPageState('{}').showIsolatedNodes).toBe(true);
  });

  it('should parse a valid host state payload', () => {
    const parsed = parseAppPageState(
      JSON.stringify({
        page: 'explorer',
        filterModel: 'dm:model',
        filterView: 'dm:view',
        selectedNodeId: 'space:node-1',
        showIsolatedNodes: false,
      }),
    );

    expect(parsed.page).toBe('explorer');
    expect(parsed.filterModel).toBe('dm:model');
    expect(parsed.filterView).toBe('dm:view');
    expect(parsed.selectedNodeId).toBe('space:node-1');
    expect(parsed.showIsolatedNodes).toBe(false);
  });
});

describe('usePageState', () => {
  it('should seed from initialState and push changes via syncInternalState', async () => {
    const syncInternalState = vi.fn(async () => undefined);
    const initial = JSON.stringify({ page: 'explorer', showIsolatedNodes: false });

    const { result } = renderHook(() =>
      usePageState({ syncInternalState }, initial),
    );

    expect(result.current.state.page).toBe('explorer');
    expect(result.current.state.showIsolatedNodes).toBe(false);

    await act(async () => {
      await result.current.setPageState({
        page: 'landing',
        filterModel: null,
        filterView: null,
        selectedNodeId: null,
        showIsolatedNodes: true,
        landingLayoutSpacing: 50,
      });
    });

    expect(result.current.state.page).toBe('landing');
    expect(syncInternalState).toHaveBeenCalledOnce();
  });

  it('should no-op sync when host API is absent', async () => {
    const { result } = renderHook(() => usePageState(null, undefined));

    await act(async () => {
      await result.current.setPageState({
        page: 'explorer',
        filterModel: null,
        filterView: null,
        selectedNodeId: null,
        showIsolatedNodes: true,
        landingLayoutSpacing: 50,
      });
    });

    expect(result.current.state.page).toBe('explorer');
  });
});
