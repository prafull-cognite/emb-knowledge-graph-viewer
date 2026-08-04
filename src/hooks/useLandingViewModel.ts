import { useCallback, useState } from 'react';

export interface LandingViewModel {
  revealed: boolean;
  reveal: () => void;
  canReveal: boolean;
  goToExplorer: () => void;
}

export function useLandingViewModel(options: {
  nodeCount: number;
  isLoading: boolean;
  onNavigateExplorer: () => void;
}): LandingViewModel {
  const [revealed, setRevealed] = useState(false);

  const canReveal = options.nodeCount > 0 && !options.isLoading;

  const reveal = useCallback(() => {
    if (canReveal) {
      setRevealed(true);
    }
  }, [canReveal]);

  const goToExplorer = useCallback(() => {
    options.onNavigateExplorer();
  }, [options]);

  return {
    revealed,
    reveal,
    canReveal,
    goToExplorer,
  };
}
