import { AxiosInstance, InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { useUIStore } from '../store/uiStore';

/**
 * Extended config with loading key
 */
interface LoadingConfig extends InternalAxiosRequestConfig {
  _loadingKey?: string;
  _showLoading?: boolean;
}

/**
 * Configuration for API loading integration
 */
export interface ApiLoadingConfig {
  enableGlobalLoading?: boolean;
  generateLoadingKey?: (config: InternalAxiosRequestConfig) => string;
  shouldShowLoading?: (config: InternalAxiosRequestConfig) => boolean;
}

/**
 * Default loading key generator
 */
function defaultLoadingKeyGenerator(config: InternalAxiosRequestConfig): string {
  const method = config.method?.toUpperCase() || 'GET';
  const url = config.url || 'unknown';
  return `api:${method}:${url}`;
}

/**
 * Default loading visibility checker
 */
function defaultShouldShowLoading(config: InternalAxiosRequestConfig): boolean {
  // Don't show loading for GET requests by default (they're usually fast)
  // Show loading for POST, PUT, DELETE, PATCH
  const method = config.method?.toUpperCase();
  return method !== 'GET';
}

/**
 * Setup loading state interceptors for an Axios instance
 */
export function setupApiLoadingInterceptors(
  axiosInstance: AxiosInstance,
  config: ApiLoadingConfig = {}
) {
  const {
    enableGlobalLoading = true,
    generateLoadingKey = defaultLoadingKeyGenerator,
    shouldShowLoading = defaultShouldShowLoading,
  } = config;

  // Request interceptor - start loading
  axiosInstance.interceptors.request.use(
    (requestConfig: InternalAxiosRequestConfig) => {
      const loadingConfig = requestConfig as LoadingConfig;

      // Check if loading should be shown for this request
      const showLoading = shouldShowLoading(requestConfig);
      loadingConfig._showLoading = showLoading;

      if (showLoading) {
        // Generate loading key
        const loadingKey = generateLoadingKey(requestConfig);
        loadingConfig._loadingKey = loadingKey;

        // Start loading state
        const store = useUIStore.getState();
        store.startLoading(loadingKey, `${requestConfig.method?.toUpperCase()} ${requestConfig.url}`);

        if (enableGlobalLoading) {
          store.setGlobalLoading(true);
        }
      }

      return requestConfig;
    },
    (error: AxiosError) => {
      return Promise.reject(error);
    }
  );

  // Response interceptor - stop loading on success
  axiosInstance.interceptors.response.use(
    (response: AxiosResponse) => {
      const loadingConfig = response.config as LoadingConfig;

      if (loadingConfig._showLoading && loadingConfig._loadingKey) {
        const store = useUIStore.getState();
        store.stopLoading(loadingConfig._loadingKey);
      }

      return response;
    },
    (error: AxiosError) => {
      const loadingConfig = error.config as LoadingConfig;

      if (loadingConfig?._showLoading && loadingConfig._loadingKey) {
        const store = useUIStore.getState();
        store.stopLoading(loadingConfig._loadingKey);
      }

      return Promise.reject(error);
    }
  );
}

/**
 * Create a custom loading key for a specific request
 */
export function withLoadingKey(loadingKey: string) {
  return {
    _loadingKey: loadingKey,
    _showLoading: true,
  };
}

/**
 * Disable loading for a specific request
 */
export function withoutLoading() {
  return {
    _showLoading: false,
  };
}

/**
 * Helper to make API calls with custom loading configuration
 */
export function createApiCallWithLoading<T = any>(
  apiCall: () => Promise<T>,
  loadingKey: string,
  options?: {
    message?: string;
    showOverlay?: boolean;
  }
): Promise<T> {
  const store = useUIStore.getState();

  // Start loading
  if (options?.showOverlay) {
    store.showLoadingOverlay(options.message);
  } else {
    store.startLoading(loadingKey, options?.message);
  }

  return apiCall()
    .then((result) => {
      // Stop loading on success
      if (options?.showOverlay) {
        store.hideLoadingOverlay();
      } else {
        store.stopLoading(loadingKey);
      }
      return result;
    })
    .catch((error) => {
      // Stop loading on error
      if (options?.showOverlay) {
        store.hideLoadingOverlay();
      } else {
        store.stopLoading(loadingKey);
      }
      throw error;
    });
}
