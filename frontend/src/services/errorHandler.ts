import { AxiosError } from 'axios';
import type { ApiError } from './types';

/**
 * Error severity levels for logging and reporting
 */
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

/**
 * Error category for classification
 */
export enum ErrorCategory {
  AUTHENTICATION = 'authentication',
  NETWORK = 'network',
  VALIDATION = 'validation',
  SERVER = 'server',
  CLIENT = 'client',
  UNKNOWN = 'unknown',
}

/**
 * Structured error information
 */
export interface ErrorInfo {
  message: string;
  category: ErrorCategory;
  severity: ErrorSeverity;
  statusCode?: number;
  code?: string;
  details?: Record<string, unknown>;
  timestamp: number;
  retryable: boolean;
}

/**
 * Extract error message from API error response
 */
export const getErrorMessage = (error: unknown): string => {
  if (error instanceof AxiosError) {
    // Check if error response has a message
    const apiError = error.response?.data as ApiError | undefined;
    if (apiError?.message) {
      return apiError.message;
    }

    // Handle network errors
    if (error.code === 'ECONNABORTED') {
      return 'Request timeout. Please try again.';
    }

    if (error.code === 'ERR_NETWORK') {
      return 'Network error. Please check your connection.';
    }

    // Handle HTTP status codes
    if (error.response?.status) {
      switch (error.response.status) {
        case 400:
          return 'Invalid request. Please check your input.';
        case 401:
          return 'Authentication required. Please login.';
        case 403:
          return 'Access denied. You do not have permission.';
        case 404:
          return 'Resource not found.';
        case 409:
          return 'Conflict. The resource already exists.';
        case 429:
          return 'Too many requests. Please try again later.';
        case 500:
          return 'Server error. Please try again later.';
        case 503:
          return 'Service unavailable. Please try again later.';
        default:
          return `Request failed with status ${error.response.status}`;
      }
    }

    // Fallback to error message
    return error.message || 'An unexpected error occurred';
  }

  // Handle non-Axios errors
  if (error instanceof Error) {
    return error.message;
  }

  return 'An unexpected error occurred';
};

/**
 * Check if error is an authentication error
 */
export const isAuthError = (error: unknown): boolean => {
  if (error instanceof AxiosError) {
    return error.response?.status === 401;
  }
  return false;
};

/**
 * Check if error is a network error
 */
export const isNetworkError = (error: unknown): boolean => {
  if (error instanceof AxiosError) {
    return error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED';
  }
  return false;
};

/**
 * Check if error is a validation error
 */
export const isValidationError = (error: unknown): boolean => {
  if (error instanceof AxiosError) {
    return error.response?.status === 400;
  }
  return false;
};

/**
 * Check if error is a server error (5xx)
 */
export const isServerError = (error: unknown): boolean => {
  if (error instanceof AxiosError) {
    const status = error.response?.status;
    return status !== undefined && status >= 500 && status < 600;
  }
  return false;
};

/**
 * Check if error is retryable
 */
export const isRetryableError = (error: unknown): boolean => {
  if (error instanceof AxiosError) {
    // Network errors and timeouts are retryable
    if (error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') {
      return true;
    }

    // 5xx server errors are retryable
    const status = error.response?.status;
    if (status !== undefined && status >= 500 && status < 600) {
      return true;
    }

    // 429 Too Many Requests is retryable
    if (status === 429) {
      return true;
    }
  }
  return false;
};

/**
 * Categorize error type
 */
export const categorizeError = (error: unknown): ErrorCategory => {
  if (error instanceof AxiosError) {
    const status = error.response?.status;

    if (status === 401 || status === 403) {
      return ErrorCategory.AUTHENTICATION;
    }

    if (error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') {
      return ErrorCategory.NETWORK;
    }

    if (status === 400 || status === 422) {
      return ErrorCategory.VALIDATION;
    }

    if (status !== undefined && status >= 500) {
      return ErrorCategory.SERVER;
    }

    if (status !== undefined && status >= 400 && status < 500) {
      return ErrorCategory.CLIENT;
    }
  }

  return ErrorCategory.UNKNOWN;
};

/**
 * Determine error severity
 */
export const getErrorSeverity = (error: unknown): ErrorSeverity => {
  if (error instanceof AxiosError) {
    const status = error.response?.status;

    // Critical: Authentication failures, server errors
    if (status === 401 || status === 403 || (status !== undefined && status >= 500)) {
      return ErrorSeverity.CRITICAL;
    }

    // High: Client errors that prevent operation
    if (status === 404 || status === 409) {
      return ErrorSeverity.HIGH;
    }

    // Medium: Validation errors, rate limiting
    if (status === 400 || status === 429) {
      return ErrorSeverity.MEDIUM;
    }

    // Low: Network issues (retryable)
    if (error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') {
      return ErrorSeverity.LOW;
    }
  }

  return ErrorSeverity.MEDIUM;
};

/**
 * Get comprehensive error information
 */
export const getErrorInfo = (error: unknown): ErrorInfo => {
  const message = getErrorMessage(error);
  const category = categorizeError(error);
  const severity = getErrorSeverity(error);
  const retryable = isRetryableError(error);

  let statusCode: number | undefined;
  let code: string | undefined;
  let details: Record<string, unknown> | undefined;

  if (error instanceof AxiosError) {
    statusCode = error.response?.status;
    code = error.code;
    const apiError = error.response?.data as ApiError | undefined;
    details = apiError?.details;
  }

  return {
    message,
    category,
    severity,
    statusCode,
    code,
    details,
    timestamp: Date.now(),
    retryable,
  };
};

/**
 * Log error to console (can be extended to send to logging service)
 */
export const logError = (error: unknown, context?: string, severity?: ErrorSeverity): void => {
  /* @preserve */
  // CRITICAL: Check console availability before logging
  if (typeof console === 'undefined' || !console.error || typeof console.error !== 'function') {
    // Console not available - cannot log
    if (import.meta.env.DEV) {
      // In development, try to alert the user
      try {
        alert(`Error occurred but console is unavailable: ${getErrorMessage(error)}`);
      } catch (e) {
        // Even alert failed - nothing we can do
      }
    }
    return;
  }

  const errorInfo = getErrorInfo(error);
  
  // Override severity if explicitly provided (e.g., from ErrorBoundary)
  const finalSeverity = severity || errorInfo.severity;

  const logData = {
    ...errorInfo,
    severity: finalSeverity,
    context,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
    url: typeof window !== 'undefined' ? window.location.href : undefined,
  };

  // CRITICAL: Force console.error for ALL severities to ensure visibility
  // This ensures error boundary errors are always visible when filtering console to "errors only"
  try {
    // Use window.console to bypass potential local overrides
    window.console.error(`[${finalSeverity.toUpperCase()} ERROR]`, logData);
    
    // Log original error object separately to preserve stack traces
    if (error instanceof Error) {
      window.console.error(`[${finalSeverity.toUpperCase()} ERROR] Original:`, error);
    }
  } catch (consoleError) {
    // If console.error fails, try fallback
    try {
      console.error(`[${finalSeverity.toUpperCase()} ERROR]`, logData);
      if (error instanceof Error) {
        console.error(`[${finalSeverity.toUpperCase()} ERROR] Original:`, error);
      }
    } catch (e) {
      // Even fallback failed - nothing more we can do
    }
  }

  // TODO: Send to external logging service (e.g., CloudWatch, Sentry)
  // This can be implemented based on project requirements
};

/**
 * Handle error with UI notification
 * This function integrates with the UI store to display error toasts
 */
export const handleErrorWithNotification = (
  error: unknown,
  context?: string,
  addToast?: (toast: { type: 'error' | 'warning' | 'info' | 'success'; message: string; duration?: number }) => void
): ErrorInfo => {
  const errorInfo = getErrorInfo(error);

  // Log the error
  logError(error, context);

  // Show toast notification if addToast function is provided
  if (addToast) {
    const toastType = errorInfo.severity === ErrorSeverity.CRITICAL || errorInfo.severity === ErrorSeverity.HIGH
      ? 'error'
      : 'warning';

    addToast({
      type: toastType,
      message: errorInfo.message,
      duration: 5000,
    });
  }

  return errorInfo;
};

/**
 * Get recovery suggestion based on error type
 */
export const getRecoverySuggestion = (error: unknown): string | null => {
  if (error instanceof AxiosError) {
    const status = error.response?.status;

    if (status === 401) {
      return 'Please log in again to continue.';
    }

    if (status === 403) {
      return 'You do not have permission to perform this action. Contact support if you believe this is an error.';
    }

    if (status === 404) {
      return 'The requested resource was not found. Please check the URL or try again.';
    }

    if (status === 429) {
      return 'You have made too many requests. Please wait a moment and try again.';
    }

    if (error.code === 'ERR_NETWORK') {
      return 'Please check your internet connection and try again.';
    }

    if (error.code === 'ECONNABORTED') {
      return 'The request took too long. Please try again.';
    }

    if (status !== undefined && status >= 500) {
      return 'Our servers are experiencing issues. Please try again in a few moments.';
    }
  }

  return null;
};
