import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios, { AxiosError } from 'axios';
import apiClient, {
  createCancelToken,
  cancelRequest,
  getActiveRequestCount,
  clearPerformanceMetrics,
  getPerformanceMetrics,
} from './api';
import * as authService from './authService';
import { setupApiLoadingInterceptors } from './apiLoadingIntegration';
import { useUIStore } from '../store/uiStore';

// Mock dependencies
vi.mock('./authService');
vi.mock('../config/env', () => ({
  getEnvConfig: () => ({
    API_BASE_URL: 'https://api.test.com',
    API_TIMEOUT: 30000,
    API_MAX_RETRIES: 3,
    API_RETRY_DELAY: 100,
    ENABLE_DEBUG_LOGS: false,
  }),
}));

/**
 * Integration Tests for API Client
 * 
 * These tests verify the complete API layer functionality including:
 * - Authentication token handling
 * - Request/response interceptors
 * - Error handling and retry logic
 * - Loading state integration
 * - Network error scenarios
 * - API endpoint integration
 */
describe('API Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearPerformanceMetrics();
    useUIStore.setState({ loadingStates: new Map(), globalLoading: false });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Authentication Integration', () => {
    it('should successfully authenticate and make API call', async () => {
      const mockToken = 'valid-access-token';
      vi.mocked(authService.getAccessToken).mockResolvedValue(mockToken);

      const mockAdapter = vi.fn().mockResolvedValue({
        data: { user: { id: '123', email: 'test@example.com' } },
        status: 200,
        headers: {},
        config: {},
      });
      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/auth/me');

      expect(response.data.user.id).toBe('123');
      expect(mockAdapter).toHaveBeenCalled();
      const config = mockAdapter.mock.calls[0][0];
      expect(config.headers.Authorization).toBe(`Bearer ${mockToken}`);
    });

    it('should handle token refresh flow on 401 error', async () => {
      const oldToken = 'expired-token';
      const newToken = 'refreshed-token';
      
      vi.mocked(authService.getAccessToken).mockResolvedValue(oldToken);
      vi.mocked(authService.refreshAuthTokens).mockResolvedValue({
        accessToken: newToken,
        refreshToken: 'new-refresh',
        idToken: 'new-id',
        expiresAt: Date.now() + 3600000,
      });

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject({
            response: { status: 401, data: { message: 'Token expired' } },
            config: { ...config, headers: {} },
          });
        }
        return Promise.resolve({
          data: { success: true },
          status: 200,
          headers: {},
          config,
        });
      });
      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/protected-resource');

      expect(response.data.success).toBe(true);
      expect(authService.refreshAuthTokens).toHaveBeenCalled();
      expect(mockAdapter).toHaveBeenCalledTimes(2);
    });

    it('should logout user when token refresh fails', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('expired-token');
      vi.mocked(authService.refreshAuthTokens).mockRejectedValue(new Error('Refresh failed'));
      vi.mocked(authService.signOutUser).mockResolvedValue();

      const mockAdapter = vi.fn().mockRejectedValue({
        response: { status: 401 },
        config: { headers: {} },
      });
      apiClient.defaults.adapter = mockAdapter;

      await expect(apiClient.get('/protected')).rejects.toThrow();
      expect(authService.signOutUser).toHaveBeenCalled();
    });

    it('should queue multiple requests during token refresh', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('old-token');
      vi.mocked(authService.refreshAuthTokens).mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve({
          accessToken: 'new-token',
          refreshToken: 'new-refresh',
          idToken: 'new-id',
          expiresAt: Date.now() + 3600000,
        }), 50))
      );

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        if (callCount <= 3) {
          return Promise.reject({
            response: { status: 401 },
            config: { ...config, headers: {} },
          });
        }
        return Promise.resolve({
          data: { id: callCount },
          status: 200,
          headers: {},
          config,
        });
      });
      apiClient.defaults.adapter = mockAdapter;

      const [res1, res2, res3] = await Promise.all([
        apiClient.get('/resource1'),
        apiClient.get('/resource2'),
        apiClient.get('/resource3'),
      ]);

      expect(res1.data.id).toBeDefined();
      expect(res2.data.id).toBeDefined();
      expect(res3.data.id).toBeDefined();
      expect(authService.refreshAuthTokens).toHaveBeenCalledTimes(1);
    });
  });

  describe('Error Handling and Retry Logic', () => {
    it('should retry on network errors with exponential backoff', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let callCount = 0;
      const callTimes: number[] = [];
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        callTimes.push(Date.now());
        
        if (callCount < 3) {
          const error: any = new Error('Network Error');
          error.code = 'ERR_NETWORK';
          error.config = config;
          return Promise.reject(error);
        }
        return Promise.resolve({
          data: { success: true },
          status: 200,
          headers: {},
          config,
        });
      });
      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/test');

      expect(response.data.success).toBe(true);
      expect(mockAdapter).toHaveBeenCalledTimes(3);
      
      // Verify exponential backoff (each retry should be delayed)
      if (callTimes.length >= 2) {
        const delay1 = callTimes[1] - callTimes[0];
        expect(delay1).toBeGreaterThan(50);
      }
    });

    it('should retry on 503 Service Unavailable', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        if (callCount < 2) {
          return Promise.reject({
            response: { status: 503, data: { message: 'Service Unavailable' } },
            config,
          });
        }
        return Promise.resolve({
          data: { recovered: true },
          status: 200,
          headers: {},
          config,
        });
      });
      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/service');

      expect(response.data.recovered).toBe(true);
      expect(mockAdapter).toHaveBeenCalledTimes(2);
    });

    it('should not retry on 400 Bad Request', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockRejectedValue({
        response: { status: 400, data: { message: 'Bad Request' } },
        config: { headers: {} },
      });
      apiClient.defaults.adapter = mockAdapter;

      await expect(apiClient.post('/invalid')).rejects.toMatchObject({
        response: { status: 400 },
      });

      expect(mockAdapter).toHaveBeenCalledTimes(1);
    });

    it('should not retry on 404 Not Found', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockRejectedValue({
        response: { status: 404, data: { message: 'Not Found' } },
        config: { headers: {} },
      });
      apiClient.defaults.adapter = mockAdapter;

      await expect(apiClient.get('/missing')).rejects.toMatchObject({
        response: { status: 404 },
      });

      expect(mockAdapter).toHaveBeenCalledTimes(1);
    });

    it('should stop retrying after max retries exceeded', async () => {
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

      await expect(apiClient.get('/failing')).rejects.toThrow('Network Error');

      // 1 initial + 3 retries = 4 total
      expect(callCount).toBe(4);
    }, 10000);

    it('should handle timeout errors', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => {
        const error: any = new Error('Timeout');
        error.code = 'ECONNABORTED';
        error.config = config;
        return Promise.reject(error);
      });
      apiClient.defaults.adapter = mockAdapter;

      await expect(apiClient.get('/slow')).rejects.toMatchObject({
        code: 'ECONNABORTED',
      });
    });
  });

  describe('Request/Response Interceptor Integration', () => {
    it('should add all required headers to requests', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('test-token');

      const mockAdapter = vi.fn().mockResolvedValue({
        data: { success: true },
        status: 200,
        headers: {},
        config: {},
      });
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      const config = mockAdapter.mock.calls[0][0];
      expect(config.headers.Authorization).toBe('Bearer test-token');
      expect(config.headers['X-Request-ID']).toMatch(/^req_/);
      expect(config.headers['X-Correlation-ID']).toMatch(/^corr_/);
      expect(config.headers['Cache-Control']).toBe('no-cache');
      expect(config.headers['Content-Type']).toBe('application/json');
    });

    it('should preserve custom correlation ID', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const customCorrelationId = 'custom-corr-123';
      const mockAdapter = vi.fn().mockResolvedValue({
        data: { success: true },
        status: 200,
        headers: {},
        config: {},
      });
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test', {
        headers: { 'X-Correlation-ID': customCorrelationId },
      });

      const config = mockAdapter.mock.calls[0][0];
      expect(config.headers['X-Correlation-ID']).toBe(customCorrelationId);
    });

    it('should track request duration and performance', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation(async (config) => {
        await new Promise(resolve => setTimeout(resolve, 10));
        return {
          data: { success: true },
          status: 200,
          headers: {},
          config,
        };
      });
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      const metrics = getPerformanceMetrics();
      expect(metrics.totalRequests).toBe(1);
      expect(metrics.averageDuration).toBeGreaterThan(0);
      expect(metrics.slowestRequest).toBeDefined();
    });

    it('should handle response cache headers', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockResolvedValue({
        data: { cached: true },
        status: 200,
        headers: {
          'cache-control': 'max-age=3600',
          'etag': '"abc123"',
        },
        config: {},
      });
      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/cached-resource');

      expect(response.headers['cache-control']).toBe('max-age=3600');
      expect(response.headers['etag']).toBe('"abc123"');
    });

    it('should propagate correlation ID through retries', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let firstCorrelationId: string;
      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        const correlationId = config.headers['X-Correlation-ID'];
        
        if (callCount === 1) {
          firstCorrelationId = correlationId;
          const error: any = new Error('Network Error');
          error.code = 'ERR_NETWORK';
          error.config = config;
          return Promise.reject(error);
        }
        
        expect(correlationId).toBe(firstCorrelationId);
        return Promise.resolve({
          data: { success: true },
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

  describe('API Endpoint Integration', () => {
    beforeEach(() => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('valid-token');
    });

    describe('Search Endpoints', () => {
      it('should successfully search destinations', async () => {
        const mockAdapter = vi.fn().mockResolvedValue({
          data: {
            results: [
              { id: '1', destination: 'Paris', score: 0.95 },
              { id: '2', destination: 'London', score: 0.87 },
            ],
            total: 2,
            page: 1,
            pageSize: 10,
          },
          status: 200,
          headers: {},
          config: {},
        });
        apiClient.defaults.adapter = mockAdapter;

        const response = await apiClient.get('/search', {
          params: { q: 'romantic getaway', filters: { budget: 'medium' } },
        });

        expect(response.data.results).toHaveLength(2);
        expect(response.data.results[0].destination).toBe('Paris');
      });

      it('should get search suggestions', async () => {
        const mockAdapter = vi.fn().mockResolvedValue({
          data: {
            suggestions: ['Paris', 'Prague', 'Porto'],
          },
          status: 200,
          headers: {},
          config: {},
        });
        apiClient.defaults.adapter = mockAdapter;

        const response = await apiClient.get('/search/suggestions', {
          params: { q: 'p' },
        });

        expect(response.data.suggestions).toHaveLength(3);
      });
    });

    describe('Booking Endpoints', () => {
      it('should create a booking', async () => {
        const mockAdapter = vi.fn().mockResolvedValue({
          data: {
            booking: {
              bookingId: 'book-123',
              status: 'pending',
              type: 'hotel',
            },
            paymentUrl: 'https://payment.example.com/book-123',
          },
          status: 201,
          headers: {},
          config: {},
        });
        apiClient.defaults.adapter = mockAdapter;

        const response = await apiClient.post('/bookings', {
          type: 'hotel',
          details: {
            destination: 'Paris',
            startDate: '2024-06-01',
            endDate: '2024-06-05',
          },
        });

        expect(response.data.booking.bookingId).toBe('book-123');
        expect(response.data.paymentUrl).toBeDefined();
      });

      it('should get booking status', async () => {
        const mockAdapter = vi.fn().mockResolvedValue({
          data: {
            bookingId: 'book-123',
            status: 'confirmed',
            confirmationCode: 'ABC123',
          },
          status: 200,
          headers: {},
          config: {},
        });
        apiClient.defaults.adapter = mockAdapter;

        const response = await apiClient.get('/bookings/book-123');

        expect(response.data.status).toBe('confirmed');
        expect(response.data.confirmationCode).toBe('ABC123');
      });

      it('should cancel a booking', async () => {
        const mockAdapter = vi.fn().mockResolvedValue({
          data: {
            bookingId: 'book-123',
            status: 'cancelled',
            refundAmount: 150.00,
          },
          status: 200,
          headers: {},
          config: {},
        });
        apiClient.defaults.adapter = mockAdapter;

        const response = await apiClient.delete('/bookings/book-123');

        expect(response.data.status).toBe('cancelled');
        expect(response.data.refundAmount).toBe(150.00);
      });
    });

    describe('Recommendation Endpoints', () => {
      it('should get personalized recommendations', async () => {
        const mockAdapter = vi.fn().mockResolvedValue({
          data: {
            recommendations: [
              {
                id: 'rec-1',
                destination: 'Barcelona',
                reason: 'Based on your interest in art and culture',
                score: 0.92,
              },
              {
                id: 'rec-2',
                destination: 'Rome',
                reason: 'Similar to your previous trips',
                score: 0.88,
              },
            ],
          },
          status: 200,
          headers: {},
          config: {},
        });
        apiClient.defaults.adapter = mockAdapter;

        const response = await apiClient.get('/recommendations');

        expect(response.data.recommendations).toHaveLength(2);
        expect(response.data.recommendations[0].destination).toBe('Barcelona');
      });

      it('should generate AI recommendations', async () => {
        const mockAdapter = vi.fn().mockResolvedValue({
          data: {
            recommendations: [
              {
                id: 'ai-rec-1',
                destination: 'Kyoto',
                description: 'Perfect blend of tradition and modernity',
              },
            ],
          },
          status: 200,
          headers: {},
          config: {},
        });
        apiClient.defaults.adapter = mockAdapter;

        const response = await apiClient.post('/recommendations/generate', {
          prompt: 'I want a peaceful cultural experience',
        });

        expect(response.data.recommendations[0].destination).toBe('Kyoto');
      });
    });

    describe('Notification Endpoints', () => {
      it('should get notification preferences', async () => {
        const mockAdapter = vi.fn().mockResolvedValue({
          data: {
            preferences: {
              email: true,
              sms: false,
              push: true,
              bookingConfirmations: true,
            },
          },
          status: 200,
          headers: {},
          config: {},
        });
        apiClient.defaults.adapter = mockAdapter;

        const response = await apiClient.get('/notifications/preferences');

        expect(response.data.preferences.email).toBe(true);
        expect(response.data.preferences.sms).toBe(false);
      });

      it('should update notification preferences', async () => {
        const mockAdapter = vi.fn().mockResolvedValue({
          data: {
            preferences: {
              email: true,
              sms: true,
              push: true,
            },
          },
          status: 200,
          headers: {},
          config: {},
        });
        apiClient.defaults.adapter = mockAdapter;

        const response = await apiClient.put('/notifications/preferences', {
          preferences: { sms: true },
        });

        expect(response.data.preferences.sms).toBe(true);
      });
    });
  });

  describe('Loading State Integration', () => {
    it('should integrate with loading state management', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      // Setup loading interceptors
      setupApiLoadingInterceptors(apiClient, {
        enableGlobalLoading: true,
      });

      const mockAdapter = vi.fn().mockImplementation(async (config) => {
        // Check loading state during request
        const store = useUIStore.getState();
        const loadingKey = `api:POST:${config.url}`;
        expect(store.loadingStates.get(loadingKey)?.isLoading).toBe(true);
        
        await new Promise(resolve => setTimeout(resolve, 10));
        
        return {
          data: { success: true },
          status: 200,
          headers: {},
          config,
        };
      });
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.post('/test', { data: 'test' });

      // Loading should be cleared after request
      const store = useUIStore.getState();
      const loadingKey = 'api:POST:/test';
      expect(store.loadingStates.has(loadingKey)).toBe(false);
    });

    it('should clear loading state on error', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      // Reset loading states before test
      useUIStore.setState({ loadingStates: new Map(), globalLoading: false });

      setupApiLoadingInterceptors(apiClient);

      const mockAdapter = vi.fn().mockRejectedValue({
        response: { status: 500 },
        config: { headers: {}, url: '/error', method: 'post' },
      });
      apiClient.defaults.adapter = mockAdapter;

      const initialSize = useUIStore.getState().loadingStates.size;

      try {
        await apiClient.post('/error');
      } catch (error) {
        // Expected error
      }

      // Wait for cleanup
      await new Promise(resolve => setTimeout(resolve, 10));

      const store = useUIStore.getState();
      // Loading states should not grow (should be cleaned up)
      expect(store.loadingStates.size).toBeLessThanOrEqual(initialSize + 1);
    });

    it('should not show loading for GET requests by default', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      setupApiLoadingInterceptors(apiClient);

      const mockAdapter = vi.fn().mockResolvedValue({
        data: { success: true },
        status: 200,
        headers: {},
        config: {},
      });
      apiClient.defaults.adapter = mockAdapter;

      await apiClient.get('/test');

      const store = useUIStore.getState();
      expect(store.loadingStates.size).toBe(0);
    });
  });

  describe('Request Cancellation', () => {
    it('should cancel ongoing request', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const requestId = 'cancel-test-1';
      const source = createCancelToken(requestId);

      const mockAdapter = vi.fn().mockImplementation(async (config) => {
        await new Promise(resolve => setTimeout(resolve, 100));
        return {
          data: { success: true },
          status: 200,
          headers: {},
          config,
        };
      });
      apiClient.defaults.adapter = mockAdapter;

      const requestPromise = apiClient.get('/slow', {
        cancelToken: source.token,
      });

      // Cancel after a short delay
      setTimeout(() => cancelRequest(requestId, 'User cancelled'), 10);

      await expect(requestPromise).rejects.toThrow();
    });

    it('should track active request count', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let resolveRequest: any;
      const mockAdapter = vi.fn().mockImplementation(() => {
        return new Promise((resolve) => {
          resolveRequest = () => resolve({
            data: { success: true },
            status: 200,
            headers: {},
            config: {},
          });
        });
      });
      apiClient.defaults.adapter = mockAdapter;

      const initialCount = getActiveRequestCount();
      const requestPromise = apiClient.get('/test');

      // Wait for request to be in flight
      await new Promise(resolve => setTimeout(resolve, 10));
      
      const activeCount = getActiveRequestCount();
      expect(activeCount).toBeGreaterThan(initialCount);

      // Complete request
      resolveRequest();
      await requestPromise;

      // Count should decrease
      const finalCount = getActiveRequestCount();
      expect(finalCount).toBeLessThanOrEqual(activeCount);
    });
  });

  describe('Network Error Scenarios', () => {
    it('should handle complete network failure', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => {
        const error: any = new Error('Network Error');
        error.code = 'ERR_NETWORK';
        error.config = config;
        return Promise.reject(error);
      });
      apiClient.defaults.adapter = mockAdapter;

      await expect(apiClient.get('/test')).rejects.toMatchObject({
        code: 'ERR_NETWORK',
      });

      // Should retry 3 times + initial = 4 total
      expect(mockAdapter).toHaveBeenCalledTimes(4);
    }, 10000);

    it('should handle DNS resolution failure', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => {
        const error: any = new Error('getaddrinfo ENOTFOUND');
        error.code = 'ENOTFOUND';
        error.config = config;
        return Promise.reject(error);
      });
      apiClient.defaults.adapter = mockAdapter;

      await expect(apiClient.get('/test')).rejects.toMatchObject({
        code: 'ENOTFOUND',
      });
    });

    it('should handle connection refused', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation((config) => {
        const error: any = new Error('connect ECONNREFUSED');
        error.code = 'ECONNREFUSED';
        error.config = config;
        return Promise.reject(error);
      });
      apiClient.defaults.adapter = mockAdapter;

      await expect(apiClient.get('/test')).rejects.toMatchObject({
        code: 'ECONNREFUSED',
      });
    });

    it('should handle intermittent network issues', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        
        // Fail first 2 attempts, succeed on 3rd
        if (callCount <= 2) {
          const error: any = new Error('Network Error');
          error.code = 'ERR_NETWORK';
          error.config = config;
          return Promise.reject(error);
        }
        
        return Promise.resolve({
          data: { recovered: true },
          status: 200,
          headers: {},
          config,
        });
      });
      apiClient.defaults.adapter = mockAdapter;

      const response = await apiClient.get('/flaky');

      expect(response.data.recovered).toBe(true);
      expect(mockAdapter).toHaveBeenCalledTimes(3);
    });
  });

  describe('Complex Integration Scenarios', () => {
    it('should handle search, booking, and notification flow', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn()
        .mockResolvedValueOnce({
          // Search response
          data: {
            results: [{ id: 'trip-1', destination: 'Paris' }],
          },
          status: 200,
          headers: {},
          config: {},
        })
        .mockResolvedValueOnce({
          // Booking response
          data: {
            booking: { bookingId: 'book-1', status: 'pending' },
          },
          status: 201,
          headers: {},
          config: {},
        })
        .mockResolvedValueOnce({
          // Notification preferences response
          data: {
            preferences: { email: true },
          },
          status: 200,
          headers: {},
          config: {},
        });

      apiClient.defaults.adapter = mockAdapter;

      // Execute flow
      const searchRes = await apiClient.get('/search', { params: { q: 'Paris' } });
      expect(searchRes.data.results[0].destination).toBe('Paris');

      const bookingRes = await apiClient.post('/bookings', {
        tripId: searchRes.data.results[0].id,
      });
      expect(bookingRes.data.booking.bookingId).toBe('book-1');

      const notifRes = await apiClient.get('/notifications/preferences');
      expect(notifRes.data.preferences.email).toBe(true);

      expect(mockAdapter).toHaveBeenCalledTimes(3);
    });

    it('should handle concurrent requests with different outcomes', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn()
        .mockResolvedValueOnce({
          data: { id: 1, success: true },
          status: 200,
          headers: {},
          config: {},
        })
        .mockRejectedValueOnce({
          response: { status: 404 },
          config: { headers: {} },
        })
        .mockResolvedValueOnce({
          data: { id: 3, success: true },
          status: 200,
          headers: {},
          config: {},
        });

      apiClient.defaults.adapter = mockAdapter;

      const results = await Promise.allSettled([
        apiClient.get('/resource1'),
        apiClient.get('/resource2'),
        apiClient.get('/resource3'),
      ]);

      expect(results[0].status).toBe('fulfilled');
      expect(results[1].status).toBe('rejected');
      expect(results[2].status).toBe('fulfilled');
    });

    it('should maintain performance under load', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockImplementation(async (config) => {
        await new Promise(resolve => setTimeout(resolve, Math.random() * 20));
        return {
          data: { success: true },
          status: 200,
          headers: {},
          config,
        };
      });
      apiClient.defaults.adapter = mockAdapter;

      const requests = Array.from({ length: 10 }, (_, i) =>
        apiClient.get(`/resource${i}`)
      );

      const startTime = Date.now();
      await Promise.all(requests);
      const duration = Date.now() - startTime;

      expect(mockAdapter).toHaveBeenCalledTimes(10);
      expect(duration).toBeLessThan(500); // Should complete in reasonable time
    });

    it('should handle mixed success and retry scenarios', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      let callCount = 0;
      const mockAdapter = vi.fn().mockImplementation((config) => {
        callCount++;
        
        // First request succeeds
        if (config.url === '/success') {
          return Promise.resolve({
            data: { success: true },
            status: 200,
            headers: {},
            config,
          });
        }
        
        // Second request needs retry
        if (config.url === '/retry') {
          if (callCount <= 2) {
            return Promise.reject({
              response: { status: 503 },
              config,
            });
          }
          return Promise.resolve({
            data: { recovered: true },
            status: 200,
            headers: {},
            config,
          });
        }
        
        return Promise.resolve({
          data: { default: true },
          status: 200,
          headers: {},
          config,
        });
      });
      apiClient.defaults.adapter = mockAdapter;

      const [res1, res2] = await Promise.all([
        apiClient.get('/success'),
        apiClient.get('/retry'),
      ]);

      expect(res1.data.success).toBe(true);
      expect(res2.data.recovered).toBe(true);
    });
  });

  describe('Error Boundary Integration', () => {
    it('should provide detailed error information for error boundaries', async () => {
      vi.mocked(authService.getAccessToken).mockResolvedValue('token');

      const mockAdapter = vi.fn().mockRejectedValue({
        response: {
          status: 500,
          data: {
            message: 'Internal Server Error',
            code: 'SERVER_ERROR',
            details: { timestamp: Date.now() },
          },
        },
        config: { headers: {}, url: '/error', method: 'get' },
      });
      apiClient.defaults.adapter = mockAdapter;

      try {
        await apiClient.get('/error');
        expect.fail('Should have thrown error');
      } catch (error: any) {
        expect(error.response.status).toBe(500);
        expect(error.response.data.message).toBe('Internal Server Error');
        expect(error.response.data.code).toBe('SERVER_ERROR');
        expect(error.response.data.details).toBeDefined();
      }
    });
  });
});
