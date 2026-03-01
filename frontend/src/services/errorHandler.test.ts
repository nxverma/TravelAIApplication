import { describe, it, expect, vi } from 'vitest';
import { AxiosError } from 'axios';
import {
  getErrorMessage,
  isAuthError,
  isNetworkError,
  isValidationError,
  isServerError,
  isRetryableError,
  categorizeError,
  getErrorSeverity,
  getErrorInfo,
  logError,
  handleErrorWithNotification,
  getRecoverySuggestion,
  ErrorCategory,
  ErrorSeverity,
} from './errorHandler';
import type { ApiError } from './types';

describe('Error Handler', () => {
  describe('getErrorMessage', () => {
    it('should extract message from API error response', () => {
      const apiError: ApiError = {
        message: 'Invalid credentials',
        code: 'AUTH_ERROR',
      };

      const axiosError = new AxiosError('Request failed');
      axiosError.response = {
        status: 401,
        data: apiError,
        statusText: 'Unauthorized',
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Invalid credentials');
    });

    it('should handle network errors', () => {
      const axiosError = new AxiosError('Network Error');
      axiosError.code = 'ERR_NETWORK';

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Network error. Please check your connection.');
    });

    it('should handle timeout errors', () => {
      const axiosError = new AxiosError('Timeout');
      axiosError.code = 'ECONNABORTED';

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Request timeout. Please try again.');
    });

    it('should handle 400 Bad Request', () => {
      const axiosError = new AxiosError('Bad Request');
      axiosError.response = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Invalid request. Please check your input.');
    });

    it('should handle 401 Unauthorized', () => {
      const axiosError = new AxiosError('Unauthorized');
      axiosError.response = {
        status: 401,
        data: {},
        statusText: 'Unauthorized',
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Authentication required. Please login.');
    });

    it('should handle 403 Forbidden', () => {
      const axiosError = new AxiosError('Forbidden');
      axiosError.response = {
        status: 403,
        data: {},
        statusText: 'Forbidden',
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Access denied. You do not have permission.');
    });

    it('should handle 404 Not Found', () => {
      const axiosError = new AxiosError('Not Found');
      axiosError.response = {
        status: 404,
        data: {},
        statusText: 'Not Found',
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Resource not found.');
    });

    it('should handle 409 Conflict', () => {
      const axiosError = new AxiosError('Conflict');
      axiosError.response = {
        status: 409,
        data: {},
        statusText: 'Conflict',
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Conflict. The resource already exists.');
    });

    it('should handle 429 Too Many Requests', () => {
      const axiosError = new AxiosError('Too Many Requests');
      axiosError.response = {
        status: 429,
        data: {},
        statusText: 'Too Many Requests',
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Too many requests. Please try again later.');
    });

    it('should handle 500 Internal Server Error', () => {
      const axiosError = new AxiosError('Internal Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Server error. Please try again later.');
    });

    it('should handle 503 Service Unavailable', () => {
      const axiosError = new AxiosError('Service Unavailable');
      axiosError.response = {
        status: 503,
        data: {},
        statusText: 'Service Unavailable',
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Service unavailable. Please try again later.');
    });

    it('should handle unknown status codes', () => {
      const axiosError = new AxiosError('Unknown Error');
      axiosError.response = {
        status: 418,
        data: {},
        statusText: "I'm a teapot",
        headers: {},
        config: {} as any,
      };

      const message = getErrorMessage(axiosError);
      expect(message).toBe('Request failed with status 418');
    });

    it('should handle generic Error objects', () => {
      const error = new Error('Something went wrong');
      const message = getErrorMessage(error);
      expect(message).toBe('Something went wrong');
    });

    it('should handle unknown error types', () => {
      const error = { unknown: 'error' };
      const message = getErrorMessage(error);
      expect(message).toBe('An unexpected error occurred');
    });
  });

  describe('isAuthError', () => {
    it('should return true for 401 errors', () => {
      const axiosError = new AxiosError('Unauthorized');
      axiosError.response = {
        status: 401,
        data: {},
        statusText: 'Unauthorized',
        headers: {},
        config: {} as any,
      };

      expect(isAuthError(axiosError)).toBe(true);
    });

    it('should return false for non-401 errors', () => {
      const axiosError = new AxiosError('Bad Request');
      axiosError.response = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      };

      expect(isAuthError(axiosError)).toBe(false);
    });

    it('should return false for non-Axios errors', () => {
      const error = new Error('Generic error');
      expect(isAuthError(error)).toBe(false);
    });
  });

  describe('isNetworkError', () => {
    it('should return true for ERR_NETWORK errors', () => {
      const axiosError = new AxiosError('Network Error');
      axiosError.code = 'ERR_NETWORK';

      expect(isNetworkError(axiosError)).toBe(true);
    });

    it('should return true for ECONNABORTED errors', () => {
      const axiosError = new AxiosError('Timeout');
      axiosError.code = 'ECONNABORTED';

      expect(isNetworkError(axiosError)).toBe(true);
    });

    it('should return false for other error codes', () => {
      const axiosError = new AxiosError('Bad Request');
      axiosError.response = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      };

      expect(isNetworkError(axiosError)).toBe(false);
    });

    it('should return false for non-Axios errors', () => {
      const error = new Error('Generic error');
      expect(isNetworkError(error)).toBe(false);
    });
  });

  describe('isValidationError', () => {
    it('should return true for 400 errors', () => {
      const axiosError = new AxiosError('Bad Request');
      axiosError.response = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      };

      expect(isValidationError(axiosError)).toBe(true);
    });

    it('should return false for non-400 errors', () => {
      const axiosError = new AxiosError('Unauthorized');
      axiosError.response = {
        status: 401,
        data: {},
        statusText: 'Unauthorized',
        headers: {},
        config: {} as any,
      };

      expect(isValidationError(axiosError)).toBe(false);
    });

    it('should return false for non-Axios errors', () => {
      const error = new Error('Generic error');
      expect(isValidationError(error)).toBe(false);
    });
  });

  describe('isServerError', () => {
    it('should return true for 5xx errors', () => {
      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      expect(isServerError(axiosError)).toBe(true);
    });

    it('should return true for 503 errors', () => {
      const axiosError = new AxiosError('Service Unavailable');
      axiosError.response = {
        status: 503,
        data: {},
        statusText: 'Service Unavailable',
        headers: {},
        config: {} as any,
      };

      expect(isServerError(axiosError)).toBe(true);
    });

    it('should return false for 4xx errors', () => {
      const axiosError = new AxiosError('Not Found');
      axiosError.response = {
        status: 404,
        data: {},
        statusText: 'Not Found',
        headers: {},
        config: {} as any,
      };

      expect(isServerError(axiosError)).toBe(false);
    });

    it('should return false for non-Axios errors', () => {
      const error = new Error('Generic error');
      expect(isServerError(error)).toBe(false);
    });
  });

  describe('isRetryableError', () => {
    it('should return true for network errors', () => {
      const axiosError = new AxiosError('Network Error');
      axiosError.code = 'ERR_NETWORK';

      expect(isRetryableError(axiosError)).toBe(true);
    });

    it('should return true for timeout errors', () => {
      const axiosError = new AxiosError('Timeout');
      axiosError.code = 'ECONNABORTED';

      expect(isRetryableError(axiosError)).toBe(true);
    });

    it('should return true for 5xx errors', () => {
      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      expect(isRetryableError(axiosError)).toBe(true);
    });

    it('should return true for 429 errors', () => {
      const axiosError = new AxiosError('Too Many Requests');
      axiosError.response = {
        status: 429,
        data: {},
        statusText: 'Too Many Requests',
        headers: {},
        config: {} as any,
      };

      expect(isRetryableError(axiosError)).toBe(true);
    });

    it('should return false for 4xx errors (except 429)', () => {
      const axiosError = new AxiosError('Not Found');
      axiosError.response = {
        status: 404,
        data: {},
        statusText: 'Not Found',
        headers: {},
        config: {} as any,
      };

      expect(isRetryableError(axiosError)).toBe(false);
    });

    it('should return false for non-Axios errors', () => {
      const error = new Error('Generic error');
      expect(isRetryableError(error)).toBe(false);
    });
  });

  describe('categorizeError', () => {
    it('should categorize 401 as AUTHENTICATION', () => {
      const axiosError = new AxiosError('Unauthorized');
      axiosError.response = {
        status: 401,
        data: {},
        statusText: 'Unauthorized',
        headers: {},
        config: {} as any,
      };

      expect(categorizeError(axiosError)).toBe(ErrorCategory.AUTHENTICATION);
    });

    it('should categorize 403 as AUTHENTICATION', () => {
      const axiosError = new AxiosError('Forbidden');
      axiosError.response = {
        status: 403,
        data: {},
        statusText: 'Forbidden',
        headers: {},
        config: {} as any,
      };

      expect(categorizeError(axiosError)).toBe(ErrorCategory.AUTHENTICATION);
    });

    it('should categorize network errors as NETWORK', () => {
      const axiosError = new AxiosError('Network Error');
      axiosError.code = 'ERR_NETWORK';

      expect(categorizeError(axiosError)).toBe(ErrorCategory.NETWORK);
    });

    it('should categorize 400 as VALIDATION', () => {
      const axiosError = new AxiosError('Bad Request');
      axiosError.response = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      };

      expect(categorizeError(axiosError)).toBe(ErrorCategory.VALIDATION);
    });

    it('should categorize 500 as SERVER', () => {
      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      expect(categorizeError(axiosError)).toBe(ErrorCategory.SERVER);
    });

    it('should categorize 404 as CLIENT', () => {
      const axiosError = new AxiosError('Not Found');
      axiosError.response = {
        status: 404,
        data: {},
        statusText: 'Not Found',
        headers: {},
        config: {} as any,
      };

      expect(categorizeError(axiosError)).toBe(ErrorCategory.CLIENT);
    });

    it('should categorize unknown errors as UNKNOWN', () => {
      const error = new Error('Generic error');
      expect(categorizeError(error)).toBe(ErrorCategory.UNKNOWN);
    });
  });

  describe('getErrorSeverity', () => {
    it('should return CRITICAL for 401 errors', () => {
      const axiosError = new AxiosError('Unauthorized');
      axiosError.response = {
        status: 401,
        data: {},
        statusText: 'Unauthorized',
        headers: {},
        config: {} as any,
      };

      expect(getErrorSeverity(axiosError)).toBe(ErrorSeverity.CRITICAL);
    });

    it('should return CRITICAL for 500 errors', () => {
      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      expect(getErrorSeverity(axiosError)).toBe(ErrorSeverity.CRITICAL);
    });

    it('should return HIGH for 404 errors', () => {
      const axiosError = new AxiosError('Not Found');
      axiosError.response = {
        status: 404,
        data: {},
        statusText: 'Not Found',
        headers: {},
        config: {} as any,
      };

      expect(getErrorSeverity(axiosError)).toBe(ErrorSeverity.HIGH);
    });

    it('should return MEDIUM for 400 errors', () => {
      const axiosError = new AxiosError('Bad Request');
      axiosError.response = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      };

      expect(getErrorSeverity(axiosError)).toBe(ErrorSeverity.MEDIUM);
    });

    it('should return LOW for network errors', () => {
      const axiosError = new AxiosError('Network Error');
      axiosError.code = 'ERR_NETWORK';

      expect(getErrorSeverity(axiosError)).toBe(ErrorSeverity.LOW);
    });

    it('should return MEDIUM for unknown errors', () => {
      const error = new Error('Generic error');
      expect(getErrorSeverity(error)).toBe(ErrorSeverity.MEDIUM);
    });
  });

  describe('getErrorInfo', () => {
    it('should return comprehensive error information', () => {
      const axiosError = new AxiosError('Unauthorized');
      axiosError.response = {
        status: 401,
        data: { message: 'Invalid token', code: 'AUTH_ERROR' },
        statusText: 'Unauthorized',
        headers: {},
        config: {} as any,
      };
      axiosError.code = 'ERR_BAD_REQUEST';

      const errorInfo = getErrorInfo(axiosError);

      expect(errorInfo.message).toBe('Invalid token');
      expect(errorInfo.category).toBe(ErrorCategory.AUTHENTICATION);
      expect(errorInfo.severity).toBe(ErrorSeverity.CRITICAL);
      expect(errorInfo.statusCode).toBe(401);
      expect(errorInfo.code).toBe('ERR_BAD_REQUEST');
      expect(errorInfo.retryable).toBe(false);
      expect(errorInfo.timestamp).toBeDefined();
    });

    it('should handle errors without response', () => {
      const axiosError = new AxiosError('Network Error');
      axiosError.code = 'ERR_NETWORK';

      const errorInfo = getErrorInfo(axiosError);

      expect(errorInfo.message).toBe('Network error. Please check your connection.');
      expect(errorInfo.category).toBe(ErrorCategory.NETWORK);
      expect(errorInfo.severity).toBe(ErrorSeverity.LOW);
      expect(errorInfo.statusCode).toBeUndefined();
      expect(errorInfo.retryable).toBe(true);
    });
  });

  describe('logError', () => {
    it('should log critical errors to console.error', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      logError(axiosError, 'Test context');

      expect(consoleSpy).toHaveBeenCalled();
      expect(consoleSpy.mock.calls[0][0]).toBe('[CRITICAL ERROR]');

      consoleSpy.mockRestore();
    });

    it('should log medium errors to console.warn', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const axiosError = new AxiosError('Bad Request');
      axiosError.response = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      };

      logError(axiosError, 'Test context');

      expect(consoleSpy).toHaveBeenCalled();
      expect(consoleSpy.mock.calls[0][0]).toBe('[MEDIUM ERROR]');

      consoleSpy.mockRestore();
    });

    it('should log low errors to console.info', () => {
      const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

      const axiosError = new AxiosError('Network Error');
      axiosError.code = 'ERR_NETWORK';

      logError(axiosError, 'Test context');

      expect(consoleSpy).toHaveBeenCalled();
      expect(consoleSpy.mock.calls[0][0]).toBe('[LOW ERROR]');

      consoleSpy.mockRestore();
    });
  });

  describe('handleErrorWithNotification', () => {
    it('should call addToast with error message', () => {
      const addToast = vi.fn();

      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      const errorInfo = handleErrorWithNotification(axiosError, 'Test context', addToast);

      expect(addToast).toHaveBeenCalledWith({
        type: 'error',
        message: 'Server error. Please try again later.',
        duration: 5000,
      });
      expect(errorInfo.severity).toBe(ErrorSeverity.CRITICAL);
    });

    it('should use warning toast for medium severity errors', () => {
      const addToast = vi.fn();

      const axiosError = new AxiosError('Bad Request');
      axiosError.response = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      };

      handleErrorWithNotification(axiosError, 'Test context', addToast);

      expect(addToast).toHaveBeenCalledWith({
        type: 'warning',
        message: 'Invalid request. Please check your input.',
        duration: 5000,
      });
    });

    it('should work without addToast function', () => {
      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      const errorInfo = handleErrorWithNotification(axiosError, 'Test context');

      expect(errorInfo).toBeDefined();
      expect(errorInfo.message).toBe('Server error. Please try again later.');
    });
  });

  describe('getRecoverySuggestion', () => {
    it('should return suggestion for 401 errors', () => {
      const axiosError = new AxiosError('Unauthorized');
      axiosError.response = {
        status: 401,
        data: {},
        statusText: 'Unauthorized',
        headers: {},
        config: {} as any,
      };

      const suggestion = getRecoverySuggestion(axiosError);
      expect(suggestion).toBe('Please log in again to continue.');
    });

    it('should return suggestion for 403 errors', () => {
      const axiosError = new AxiosError('Forbidden');
      axiosError.response = {
        status: 403,
        data: {},
        statusText: 'Forbidden',
        headers: {},
        config: {} as any,
      };

      const suggestion = getRecoverySuggestion(axiosError);
      expect(suggestion).toBe('You do not have permission to perform this action. Contact support if you believe this is an error.');
    });

    it('should return suggestion for 404 errors', () => {
      const axiosError = new AxiosError('Not Found');
      axiosError.response = {
        status: 404,
        data: {},
        statusText: 'Not Found',
        headers: {},
        config: {} as any,
      };

      const suggestion = getRecoverySuggestion(axiosError);
      expect(suggestion).toBe('The requested resource was not found. Please check the URL or try again.');
    });

    it('should return suggestion for 429 errors', () => {
      const axiosError = new AxiosError('Too Many Requests');
      axiosError.response = {
        status: 429,
        data: {},
        statusText: 'Too Many Requests',
        headers: {},
        config: {} as any,
      };

      const suggestion = getRecoverySuggestion(axiosError);
      expect(suggestion).toBe('You have made too many requests. Please wait a moment and try again.');
    });

    it('should return suggestion for network errors', () => {
      const axiosError = new AxiosError('Network Error');
      axiosError.code = 'ERR_NETWORK';

      const suggestion = getRecoverySuggestion(axiosError);
      expect(suggestion).toBe('Please check your internet connection and try again.');
    });

    it('should return suggestion for timeout errors', () => {
      const axiosError = new AxiosError('Timeout');
      axiosError.code = 'ECONNABORTED';

      const suggestion = getRecoverySuggestion(axiosError);
      expect(suggestion).toBe('The request took too long. Please try again.');
    });

    it('should return suggestion for 5xx errors', () => {
      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      const suggestion = getRecoverySuggestion(axiosError);
      expect(suggestion).toBe('Our servers are experiencing issues. Please try again in a few moments.');
    });

    it('should return null for unknown errors', () => {
      const error = new Error('Generic error');
      const suggestion = getRecoverySuggestion(error);
      expect(suggestion).toBeNull();
    });
  });
});
