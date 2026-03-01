import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AxiosError } from 'axios';
import { handleApiError, createErrorHandler } from './errorUtils';
import { useUIStore } from '../store/uiStore';

// Mock the UI store
vi.mock('../store/uiStore', () => ({
  useUIStore: {
    getState: vi.fn(),
  },
}));

describe('Error Utils', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('handleApiError', () => {
    it('should call addToast with error message', () => {
      const addToast = vi.fn();
      vi.mocked(useUIStore.getState).mockReturnValue({ addToast } as any);

      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      handleApiError(axiosError, 'Test context');

      expect(addToast).toHaveBeenCalledWith({
        type: 'error',
        message: 'Server error. Please try again later.',
        duration: 5000,
      });
    });

    it('should show recovery suggestion for retryable errors', () => {
      const addToast = vi.fn();
      vi.mocked(useUIStore.getState).mockReturnValue({ addToast } as any);

      const axiosError = new AxiosError('Network Error');
      axiosError.code = 'ERR_NETWORK';

      handleApiError(axiosError, 'Test context');

      // First toast with error message
      expect(addToast).toHaveBeenCalledWith({
        type: 'warning',
        message: 'Network error. Please check your connection.',
        duration: 5000,
      });

      // Advance timers to trigger recovery suggestion
      vi.advanceTimersByTime(500);

      // Second toast with recovery suggestion
      expect(addToast).toHaveBeenCalledWith({
        type: 'info',
        message: 'Please check your internet connection and try again.',
        duration: 7000,
      });

      expect(addToast).toHaveBeenCalledTimes(2);
    });

    it('should not show recovery suggestion for non-retryable errors', () => {
      const addToast = vi.fn();
      vi.mocked(useUIStore.getState).mockReturnValue({ addToast } as any);

      const axiosError = new AxiosError('Not Found');
      axiosError.response = {
        status: 404,
        data: {},
        statusText: 'Not Found',
        headers: {},
        config: {} as any,
      };

      handleApiError(axiosError, 'Test context');

      // Only one toast should be shown
      expect(addToast).toHaveBeenCalledTimes(1);
      expect(addToast).toHaveBeenCalledWith({
        type: 'error',
        message: 'Resource not found.',
        duration: 5000,
      });

      // Advance timers
      vi.advanceTimersByTime(500);

      // Still only one toast
      expect(addToast).toHaveBeenCalledTimes(1);
    });

    it('should handle errors without recovery suggestions', () => {
      const addToast = vi.fn();
      vi.mocked(useUIStore.getState).mockReturnValue({ addToast } as any);

      const error = new Error('Generic error');

      handleApiError(error, 'Test context');

      expect(addToast).toHaveBeenCalledTimes(1);
    });
  });

  describe('createErrorHandler', () => {
    it('should create an error handler function', () => {
      const addToast = vi.fn();
      vi.mocked(useUIStore.getState).mockReturnValue({ addToast } as any);

      const handleError = createErrorHandler();

      const axiosError = new AxiosError('Server Error');
      axiosError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      handleError(axiosError, 'Test context');

      expect(addToast).toHaveBeenCalledWith({
        type: 'error',
        message: 'Server error. Please try again later.',
        duration: 5000,
      });
    });

    it('should handle errors with context', () => {
      const addToast = vi.fn();
      vi.mocked(useUIStore.getState).mockReturnValue({ addToast } as any);

      const handleError = createErrorHandler();

      const axiosError = new AxiosError('Bad Request');
      axiosError.response = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config: {} as any,
      };

      handleError(axiosError, 'Form submission');

      expect(addToast).toHaveBeenCalledWith({
        type: 'warning',
        message: 'Invalid request. Please check your input.',
        duration: 5000,
      });
    });
  });
});
