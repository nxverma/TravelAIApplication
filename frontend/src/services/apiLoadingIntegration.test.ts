import { describe, it, expect, beforeEach, vi } from 'vitest';
import axios, { AxiosInstance } from 'axios';
import MockAdapter from 'axios-mock-adapter';
import {
  setupApiLoadingInterceptors,
  withLoadingKey,
  withoutLoading,
  createApiCallWithLoading,
} from './apiLoadingIntegration';
import { useUIStore } from '../store/uiStore';

describe('apiLoadingIntegration', () => {
  let axiosInstance: AxiosInstance;
  let mock: MockAdapter;

  beforeEach(() => {
    axiosInstance = axios.create();
    mock = new MockAdapter(axiosInstance);

    useUIStore.setState({
      globalLoading: false,
      loadingStates: new Map(),
      loadingOverlay: false,
    });
  });

  describe('setupApiLoadingInterceptors', () => {
    it('should start and stop loading for POST requests', async () => {
      setupApiLoadingInterceptors(axiosInstance);
      mock.onPost('/test').reply(200, { data: 'success' });

      const promise = axiosInstance.post('/test', { data: 'test' });

      // Loading should start immediately
      const storeDuring = useUIStore.getState();
      expect(storeDuring.globalLoading).toBe(true);

      await promise;

      // Loading should stop after response
      const storeAfter = useUIStore.getState();
      expect(storeAfter.globalLoading).toBe(false);
    });

    it('should not show loading for GET requests by default', async () => {
      setupApiLoadingInterceptors(axiosInstance);
      mock.onGet('/test').reply(200, { data: 'success' });

      await axiosInstance.get('/test');

      const store = useUIStore.getState();
      expect(store.loadingStates.size).toBe(0);
    });

    it('should stop loading on error', async () => {
      setupApiLoadingInterceptors(axiosInstance);
      mock.onPost('/test').reply(500, { error: 'Server error' });

      try {
        await axiosInstance.post('/test');
      } catch (error) {
        // Expected error
      }

      const store = useUIStore.getState();
      expect(store.globalLoading).toBe(false);
      expect(store.loadingStates.size).toBe(0);
    });

    it('should use custom loading key generator', async () => {
      const customKeyGenerator = vi.fn(() => 'custom-key');
      setupApiLoadingInterceptors(axiosInstance, {
        generateLoadingKey: customKeyGenerator,
      });
      mock.onPost('/test').reply(200);

      await axiosInstance.post('/test');

      expect(customKeyGenerator).toHaveBeenCalled();
    });

    it('should respect custom shouldShowLoading', async () => {
      setupApiLoadingInterceptors(axiosInstance, {
        shouldShowLoading: () => false,
      });
      mock.onPost('/test').reply(200);

      await axiosInstance.post('/test');

      const store = useUIStore.getState();
      expect(store.loadingStates.size).toBe(0);
    });

    it('should disable global loading when configured', async () => {
      setupApiLoadingInterceptors(axiosInstance, {
        enableGlobalLoading: false,
      });
      mock.onPost('/test').reply(200);

      const promise = axiosInstance.post('/test');

      const storeDuring = useUIStore.getState();
      expect(storeDuring.globalLoading).toBe(false);

      await promise;
    });
  });

  describe('withLoadingKey', () => {
    it('should return config with custom loading key', () => {
      const config = withLoadingKey('my-custom-key');
      expect(config._loadingKey).toBe('my-custom-key');
      expect(config._showLoading).toBe(true);
    });
  });

  describe('withoutLoading', () => {
    it('should return config that disables loading', () => {
      const config = withoutLoading();
      expect(config._showLoading).toBe(false);
    });
  });

  describe('createApiCallWithLoading', () => {
    it('should manage loading state for successful call', async () => {
      const apiCall = vi.fn().mockResolvedValue({ data: 'success' });

      const promise = createApiCallWithLoading(apiCall, 'test-key', {
        message: 'Loading...',
      });

      const storeDuring = useUIStore.getState();
      expect(storeDuring.isLoadingKey('test-key')).toBe(true);

      await promise;

      const storeAfter = useUIStore.getState();
      expect(storeAfter.isLoadingKey('test-key')).toBe(false);
    });

    it('should manage loading state for failed call', async () => {
      const apiCall = vi.fn().mockRejectedValue(new Error('API error'));

      const promise = createApiCallWithLoading(apiCall, 'test-key');

      const storeDuring = useUIStore.getState();
      expect(storeDuring.isLoadingKey('test-key')).toBe(true);

      try {
        await promise;
      } catch (error) {
        // Expected error
      }

      const storeAfter = useUIStore.getState();
      expect(storeAfter.isLoadingKey('test-key')).toBe(false);
    });

    it('should show overlay when configured', async () => {
      const apiCall = vi.fn().mockResolvedValue({ data: 'success' });

      const promise = createApiCallWithLoading(apiCall, 'test-key', {
        showOverlay: true,
        message: 'Processing...',
      });

      const storeDuring = useUIStore.getState();
      expect(storeDuring.loadingOverlay).toBe(true);
      expect(storeDuring.loadingOverlayMessage).toBe('Processing...');

      await promise;

      const storeAfter = useUIStore.getState();
      expect(storeAfter.loadingOverlay).toBe(false);
    });

    it('should hide overlay on error', async () => {
      const apiCall = vi.fn().mockRejectedValue(new Error('API error'));

      try {
        await createApiCallWithLoading(apiCall, 'test-key', {
          showOverlay: true,
        });
      } catch (error) {
        // Expected error
      }

      const store = useUIStore.getState();
      expect(store.loadingOverlay).toBe(false);
    });
  });
});
