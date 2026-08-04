export type OverviewDisplayState =
  | 'loading'
  | 'empty'
  | 'partial-failure'
  | 'total-failure'
  | 'ready';

export function deriveOverviewDisplayState(input: {
  isLoading: boolean;
  nodeCount: number;
  loadError: string | null;
  failedModels: string[];
  complete: boolean;
}): OverviewDisplayState {
  if (input.isLoading) {
    return 'loading';
  }

  if (input.loadError && input.nodeCount === 0) {
    return 'total-failure';
  }

  if (input.complete && input.nodeCount === 0 && input.failedModels.length === 0) {
    return 'empty';
  }

  if (input.failedModels.length > 0 && input.nodeCount > 0) {
    return 'partial-failure';
  }

  if (input.complete && input.nodeCount === 0 && input.failedModels.length > 0) {
    return 'total-failure';
  }

  return 'ready';
}
