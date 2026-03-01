import { useCallback, useEffect } from 'react';
import { useUIStore } from '../store/uiStore';

/**
 * Hook for managing loading states with automatic cleanup
 * 
 * @param key - Unique identifier for this loading state
 * @returns Object with loading state and control functions
 */
export function useLoading(key: string) {
  const {
    isLoadingKey,
    getLoadingState,
    startLoading,
    updateLoadingProgress,
    stopLoading,
  } = useUIStore();

  const isLoading = isLoadingKey(key);
  const loadingState = getLoadingState(key);

  const start = useCallback(
    (message?: string, progress?: number) => {
      startLoading(key, message, progress);
    },
    [key, startLoading]
  );

  const updateProgress = useCallback(
    (progress: number) => {
      updateLoadingProgress(key, progress);
    },
    [key, updateLoadingProgress]
  );

  const stop = useCallback(() => {
    stopLoading(key);
  }, [key, stopLoading]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopLoading(key);
    };
  }, [key, stopLoading]);

  return {
    isLoading,
    loadingState,
    start,
    updateProgress,
    stop,
  };
}

/**
 * Hook for managing global loading state
 */
export function useGlobalLoading() {
  const { globalLoading, setGlobalLoading } = useUIStore();

  const start = useCallback(() => {
    setGlobalLoading(true);
  }, [setGlobalLoading]);

  const stop = useCallback(() => {
    setGlobalLoading(false);
  }, [setGlobalLoading]);

  return {
    isLoading: globalLoading,
    start,
    stop,
  };
}

/**
 * Hook for managing loading overlay
 */
export function useLoadingOverlay() {
  const {
    loadingOverlay,
    loadingOverlayMessage,
    showLoadingOverlay,
    hideLoadingOverlay,
  } = useUIStore();

  const show = useCallback(
    (message?: string) => {
      showLoadingOverlay(message);
    },
    [showLoadingOverlay]
  );

  const hide = useCallback(() => {
    hideLoadingOverlay();
  }, [hideLoadingOverlay]);

  return {
    isVisible: loadingOverlay,
    message: loadingOverlayMessage,
    show,
    hide,
  };
}

/**
 * Hook for wrapping async operations with loading state
 * 
 * @param key - Unique identifier for this loading state
 * @param asyncFn - Async function to wrap
 * @returns Wrapped function that manages loading state
 */
export function useAsyncLoading<T extends (...args: any[]) => Promise<any>>(
  key: string,
  asyncFn: T
): [T, boolean] {
  const { start, stop, isLoading } = useLoading(key);

  const wrappedFn = useCallback(
    async (...args: Parameters<T>) => {
      try {
        start();
        const result = await asyncFn(...args);
        return result;
      } finally {
        stop();
      }
    },
    [asyncFn, start, stop]
  ) as T;

  return [wrappedFn, isLoading];
}
