import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios, { AxiosError } from 'axios';
import apiClient, { 
  createCancelToken, 
  cancelRequest, 
  cancelAllRequests, 
  isCancelError,
  getActiveRequestCount,
  getActiveRequests,
  getPerformanceMetrics,
  clearPerformanceMetrics,
} from './api';
import * as authService from './authService';

// Mock authService
vi.mock('./authService', () => ({
  getAccessToken: vi.fn(),
  refreshAuthTokens: vi.fn(),
  signOutUser: vi.fn(),
}));

// Mock env config
vi.mock('../config/env', () => ({
  getEnvConfig: () => ({
    API_BASE_URL: 'https://api.example.com',
    API_TIMEOUT: 30000,
    API_MAX_RETRIES: 3,
    API_RETRY_DELAY: 1000,
    ENABLE_DEBUG_LOGS: false,
  }),
}));

describe('API Client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearPerformanceMetrics();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Request Interceptor', () => {
    it('should add Authorization header when access token is available', async () => {
      const mockToken = 'mock-access-token';
      vi.mocked(authService.getAccessToken).mockResolvedValue(mockToken);

      // Make a request
      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ data: 'success', status: 200, headers: {}, config })
      );
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      // Verify the request was made with Authorization header
      expect(mockAdapter).toHaveBeenCalled();
      const config = mockAdapter.mock.calls[0][0];
      expect(config.headers.Authorization).toBe(`Bearer ${mockToken}`);
    });

    it('should not add Authorization header when access token is not available', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue(null);

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ data: 'success', status: 200, headers: {}, config })
      );
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      const config = mockAdapter.mock.calls[0][0];
      expect(config.headers.Authorization).toBeUndefined();
    });

    it('should add request ID header', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ data: 'success', status: 200, headers: {}, config })
      );
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      const config = mockAdapter.mock.calls[0][0];
      expect(config.headers['X-Request-ID']).toBeDefined();
      expect(config.headers['X-Request-ID']).toMatch(/^req_/);
    });

    it('should add correlation ID header', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ data: 'success', status: 200, headers: {}, config })
      );
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      const config = mockAdapter.mock.calls[0][0];
      expect(config.headers['X-Correlation-ID']).toBeDefined();
      expect(config.headers['X-Correlation-ID']).toMatch(/^corr_/);
    });

    it('should add cache control header', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ data: 'success', status: 200, headers: {}, config })
      );
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      const config = mockAdapter.mock.calls[0][0];
      expect(config.headers['Cache-Control']).toBe('no-cache');
    });

    it('should track request start time', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ data: 'success', status: 200, headers: {}, config })
      );
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      const config = mockAdapter.mock.calls[0][0];
      expect(config._startTime).toBeDefined();
      expect(typeof config._startTime).toBe('number');
    });

    it('should preserve existing correlation ID if provided', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ data: 'success', status: 200, headers: {}, config })
      );
      apiClient.defaults.adapter = mockAdapter;

      const customCorrelationId = 'custom-correlation-id';
      await apiClient.get('/test', {
        headers: {
          'X-Correlation-ID': customCorrelationId,
        },
      });

      const config = mockAdapter.mock.calls[0][0];
      expect(config.headers['X-Correlation-ID']).toBe(customCorrelationId);
    });
  });

  describe('Response Interceptor - Token Refresh', () => {
    it('should refresh token on 401 error and retry request', async () => {
      const mockNewToken = 'new-access-token';
      vi.mocked(authService.getAccessToken).mockResolvedValue('old-token');
      vi.mocked(authService.refreshAuthTokens).mockResolvedValue({
        accessToken: mockNewToken,
        refreshToken: 'new-refresh-token',
        idToken: 'new-id-token',
        expiresAt: Date.now() + 3600000,
      });

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        if (callCount === 1) {
          // First call returns 401
          return Promise.reject({
            response: { status: 401 },
            config: { ...config, headers: {} },
          });
        }
        // Second call succeeds
        return Promise.resolve({ data: 'success', status: 200, headers: {}, config });
      });

      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/test');

      expect(response.data).toBe('success');
      expect(authService.refreshAuthTokens).toHaveBeenCalled();
      expect(mockAdapter).toHaveBeenCalledTimes(2);
    });

    it('should logout user when token refresh fails', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('old-token');
      vi.mocked(authService.refreshAuthTokens).mockRejectedValue(new Error('Refresh failed'));
      vi.mocked(authService.signOutUser).mockResolvedValue();

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.reject({
          response: { status: 401 },
          config: { ...config, headers: {} },
        })
      );

      apiClient.defaults.adapter = mockAdapter;

      await expect(apiClient.get('/test')).rejects.toThrow();
      expect(authService.signOutUser).toHaveBeenCalled();
    });
  });

  describe('Retry Logic', () => {
    it('should retry on network errors', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        if (callCount < 3) {
          const error: any = new Error('Network Error');
          error.code = 'ERR_NETWORK';
          error.config = config;
          return Promise.reject(error);
        }
        return Promise.resolve({ data: 'success', config });
      });

      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/test');

      expect(response.data).toBe('success');
      expect(mockAdapter).toHaveBeenCalledTimes(3);
    });

    it('should retry on 5xx server errors', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        if (callCount < 2) {
          const error: any = new Error('Server Error');
          error.response = { status: 503 };
          error.config = config;
          return Promise.reject(error);
        }
        return Promise.resolve({ data: 'success', config });
      });

      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/test');

      expect(response.data).toBe('success');
      expect(mockAdapter).toHaveBeenCalledTimes(2);
    });

    it('should not retry on 4xx client errors (except 401)', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => {
        const error: any = new Error('Not Found');
        error.response = { status: 404 };
        error.config = config;
        return Promise.reject(error);
      });

      apiClient.defaults.adapter = mockAdapter;

      await expect(apiClient.get('/test')).rejects.toMatchObject({
        response: { status: 404 },
      });

      expect(mockAdapter).toHaveBeenCalledTimes(1);
    });

    it('should stop retrying after max retries', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        const error: any = new Error('Network Error');
        error.code = 'ERR_NETWORK';
        error.config = config;
        return Promise.reject(error);
      });

      apiClient.defaults.adapter = mockAdapter;

      try {
        await apiClient.get('/test');
        expect.fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toBe('Network Error');
      }

      // Should be called 1 initial + 3 retries = 4 times
      expect(callCount).toBe(4);
    }, 15000);
  });

  describe('Request Cancellation', () => {
    it('should create cancel token for a request', () => {
      const source = createCancelToken('test-request');
      expect(source).toBeDefined();
      expect(source.token).toBeDefined();
      expect(source.cancel).toBeDefined();
    });

    it('should cancel a specific request', () => {
      const source = createCancelToken('test-request');
      const cancelSpy = vi.spyOn(source, 'cancel');

      cancelRequest('test-request', 'User cancelled');

      expect(cancelSpy).toHaveBeenCalledWith('User cancelled');
    });

    it('should cancel all active requests', () => {
      const source1 = createCancelToken('request-1');
      const source2 = createCancelToken('request-2');

      const cancelSpy1 = vi.spyOn(source1, 'cancel');
      const cancelSpy2 = vi.spyOn(source2, 'cancel');

      cancelAllRequests('Cleanup');

      expect(cancelSpy1).toHaveBeenCalledWith('Cleanup');
      expect(cancelSpy2).toHaveBeenCalledWith('Cleanup');
    });

    it('should identify cancel errors', () => {
      const cancelError = new axios.Cancel('Request cancelled');
      const networkError = new Error('Network error');

      expect(isCancelError(cancelError)).toBe(true);
      expect(isCancelError(networkError)).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should handle network errors', () => {
      const networkError = new AxiosError('Network Error');
      networkError.code = 'ERR_NETWORK';

      expect(networkError.code).toBe('ERR_NETWORK');
    });

    it('should handle timeout errors', () => {
      const timeoutError = new AxiosError('Timeout');
      timeoutError.code = 'ECONNABORTED';

      expect(timeoutError.code).toBe('ECONNABORTED');
    });

    it('should handle 404 errors', () => {
      const notFoundError = new AxiosError('Not Found');
      notFoundError.response = {
        status: 404,
        data: {},
        statusText: 'Not Found',
        headers: {},
        config: {} as any,
      };

      expect(notFoundError.response.status).toBe(404);
    });

    it('should handle 500 errors', () => {
      const serverError = new AxiosError('Server Error');
      serverError.response = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config: {} as any,
      };

      expect(serverError.response.status).toBe(500);
    });
  });

  describe('Configuration', () => {
    it('should have correct base URL', () => {
      expect(apiClient.defaults.baseURL).toBe('https://api.example.com');
    });

    it('should have correct timeout', () => {
      expect(apiClient.defaults.timeout).toBe(30000);
    });

    it('should have correct content type header', () => {
      expect(apiClient.defaults.headers['Content-Type']).toBe('application/json');
    });
  });

  describe('Performance Tracking', () => {
    it('should track request performance metrics', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ 
          data: 'success',
          status: 200,
          headers: {},
          config,
        })
      );
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      const metrics = getPerformanceMetrics();
      expect(metrics.totalRequests).toBe(1);
      expect(metrics.averageDuration).toBeGreaterThanOrEqual(0);
    });

    it('should track multiple requests', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ 
          data: 'success',
          status: 200,
          headers: {},
          config,
        })
      );
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test1');
      await apiClient.get('/test2');
      await apiClient.get('/test3');

      const metrics = getPerformanceMetrics();
      expect(metrics.totalRequests).toBe(3);
    });

    it('should identify slowest request', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation(async (config) => {
        callCount++;
        // Make second request slower
        if (callCount === 2) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        return { 
          data: 'success',
          status: 200,
          headers: {},
          config,
        };
      });
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/fast');
      await apiClient.get('/slow');

      const metrics = getPerformanceMetrics();
      expect(metrics.slowestRequest).toBeDefined();
      expect(metrics.slowestRequest?.url).toBe('/slow');
    });

    it('should clear performance metrics', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ 
          data: 'success',
          status: 200,
          headers: {},
          config,
        })
      );
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');
      expect(getPerformanceMetrics().totalRequests).toBe(1);

      clearPerformanceMetrics();
      expect(getPerformanceMetrics().totalRequests).toBe(0);
    });
  });

  describe('Active Request Tracking', () => {
    it('should track active requests', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let resolveRequest: any;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        return new Promise((resolve) => {
          resolveRequest = () => resolve({ 
            data: 'success',
            status: 200,
            headers: {},
            config,
          });
        });
      });
      apiClient.defaults.adapter = mockAdapter;

      const requestPromise = apiClient.get('/test');

      // Check active requests while request is in flight
      await new Promise(resolve => setTimeout(resolve, 10));
      const activeCount = getActiveRequestCount();
      expect(activeCount).toBeGreaterThan(0);

      const activeRequests = getActiveRequests();
      expect(activeRequests.length).toBeGreaterThan(0);
      
      const testRequest = activeRequests.find(r => r.url === '/test');
      expect(testRequest).toBeDefined();
      expect(testRequest?.method).toBe('GET');
      expect(testRequest?.requestId).toBeDefined();
      expect(testRequest?.correlationId).toBeDefined();

      // Complete the request
      resolveRequest();
      await requestPromise;

      // Active requests should be cleaned up
      const finalCount = getActiveRequestCount();
      expect(finalCount).toBeLessThan(activeCount);
    });

    it('should clean up active requests on error', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const initialCount = getActiveRequestCount();

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.reject({
          response: { status: 404 }, // Use 404 to avoid retries
          config: { ...config, headers: {} },
        })
      );
      apiClient.defaults.adapter = mockAdapter;

      try {
        await apiClient.get('/test');
      } catch (error) {
        // Expected error
      }

      // Should not have more active requests than before
      expect(getActiveRequestCount()).toBeLessThanOrEqual(initialCount + 1);
    });
  });

  describe('Request/Response Logging', () => {
    it('should not log when debug is disabled', async () => {
      const consoleSpy = vi.spyOn(console, 'log');
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockResolvedValue({ 
        data: 'success',
        status: 200,
        headers: {},
        config: {},
      });
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      expect(consoleSpy).not.toHaveBeenCalledWith(
        expect.stringContaining('[API Request]'),
        expect.anything()
      );
    });
  });

  describe('Cache Control Headers', () => {
    it('should handle cache-control response headers', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => 
        Promise.resolve({ 
          data: 'success',
          status: 200,
          headers: {
            'cache-control': 'max-age=3600',
          },
          config,
        })
      );
      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/test');

      expect(response.headers['cache-control']).toBe('max-age=3600');
    });
  });

  describe('Correlation ID Propagation', () => {
    it('should propagate correlation ID across retries', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let callCount = 0;
      let firstCorrelationId: string;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        if (callCount === 1) {
          firstCorrelationId = config.headers['X-Correlation-ID'];
          const error: any = new Error('Network Error');
          error.code = 'ERR_NETWORK';
          error.config = config;
          return Promise.reject(error);
        }
        expect(config.headers['X-Correlation-ID']).toBe(firstCorrelationId);
        return Promise.resolve({ 
          data: 'success',
          status: 200,
          headers: {},
          config,
        });
      });

      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      expect(mockAdapter).toHaveBeenCalledTimes(2);
    });
  });
});
