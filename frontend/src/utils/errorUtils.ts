/**
 * Error Utilities
 * 
 * Helper functions to integrate error handling with UI notifications
 */

import { useUIStore } from '../store/uiStore';
import { handleErrorWithNotification, getRecoverySuggestion } from '../services/errorHandler';

/**
 * Handle API error and show toast notification
 * This is a convenience function that integrates with the UI store
 */
export const handleApiError = (error: unknown, context?: string): void => {
  const addToast = useUIStore.getState().addToast;

  const errorInfo = handleErrorWithNotification(error, context, addToast);

  // Add recovery suggestion if available
  const suggestion = getRecoverySuggestion(error);
  if (suggestion && errorInfo.retryable) {
    // Show a second toast with the recovery suggestion
    setTimeout(() => {
      addToast({
        type: 'info',
        message: suggestion,
        duration: 7000,
      });
    }, 500);
  }
};

/**
 * Create an error handler hook for React components
 * Usage: const handleError = useErrorHandler();
 */
export const createErrorHandler = () => {
  return (error: unknown, context?: string) => {
    handleApiError(error, context);
  };
};
