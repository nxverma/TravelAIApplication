import { useCallback, useEffect } from 'react';
import { useUIStore } from '../store/uiStore';

/**
 * Hook for managing loading states with automatic cleanup
 */
export function useLoading(key: string) {
  const {
    startLoading,
    stopLoading,
    updateLoadingProgress,
    isLoadingKey,
    getLoadingState,
  } = useUIStore();

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopLoading(key);
    };
  }, [key, stopLoading]);

  const start = useCallback(
    (message?: string, progress?: number) => {
      startLoading(key, message, progress);
    },
    [key, startLoading]
  );

  const stop = useCallback(() => {
    stopLoading(key);
  }, [key, stopLoading]);

  const updateProgress = useCallback(
    (progress: number) => {
      updateLoadingProgress(key, progress);
    },
    [key, updateLoadingProgress]
  );

  const isLoading = isLoadingKey(key);
  const loadingState = getLoadingState(key);

  return {
    isLoading,
    loadingState,
    start,
    stop,
    updateProgress,
  };
}

/**
 * Hook for managing async operations with loading states
 */
export function useAsyncLoading<T extends (...args: any[]) => Promise<any>>(
  key: string,
  asyncFn: T,
  options?: {
    onSuccess?: (result: Awaited<ReturnType<T>>) => void;
    onError?: (error: Error) => void;
    showToast?: boolean;
  }
) {
  const { start, stop, isLoading, loadingState } = useLoading(key);
  const { addToast } = useUIStore();

  const execute = useCallback(
    async (...args: Parameters<T>): Promise<Awaited<ReturnType<T>> | undefined> => {
      try {
        start();
        const result = await asyncFn(...args);
        
        if (options?.onSuccess) {
          options.onSuccess(result);
        }
        
        if (options?.showToast) {
          addToast({
            type: 'success',
            message: 'Operation completed successfully',
          });
        }
        
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error('Unknown error');
        
        if (options?.onError) {
          options.onError(err);
        }
        
        if (options?.showToast) {
          addToast({
            type: 'error',
            message: err.message || 'Operation failed',
          });
        }
        
        throw error;
      } finally {
        stop();
      }
    },
    [asyncFn, start, stop, options, addToast]
  );

  return {
    execute,
    isLoading,
    loadingState,
  };
}

/**
 * Hook for managing multiple loading states
 */
export function useMultipleLoading(keys: string[]) {
  const { isLoadingKey, getLoadingState } = useUIStore();

  const loadingStates = keys.map((key) => ({
    key,
    isLoading: isLoadingKey(key),
    state: getLoadingState(key),
  }));

  const isAnyLoading = loadingStates.some((state) => state.isLoading);
  const isAllLoading = loadingStates.every((state) => state.isLoading);

  return {
    loadingStates,
    isAnyLoading,
    isAllLoading,
  };
}

/**
 * Hook for managing global loading overlay
 */
export function useLoadingOverlay() {
  const { showLoadingOverlay, hideLoadingOverlay, loadingOverlay, loadingOverlayMessage } =
    useUIStore();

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
