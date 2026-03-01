import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig, AxiosResponse, CancelTokenSource } from 'axios';
import { getAccessToken, refreshAuthTokens, signOutUser } from './authService';
import { getEnvConfig } from '../config/env';

/**
 * API Client Configuration
 *
 * Creates and configures an Axios instance with authentication interceptors,
 * retry logic, and request cancellation support.
 * Uses the centralized environment configuration module.
 */

// Get API configuration from environment
const env = getEnvConfig();

/**
 * Extended request config with retry tracking and metadata
 */
interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _retryCount?: number;
  _requestId?: string;
  _startTime?: number;
  _correlationId?: string;
}

/**
 * Request metadata for logging and tracing
 */
interface RequestMetadata {
  requestId: string;
  correlationId: string;
  startTime: number;
  method: string;
  url: string;
}

/**
 * Sanitized log data (removes sensitive information)
 */
interface SanitizedLogData {
  method?: string;
  url?: string;
  status?: number;
  duration?: number;
  requestId?: string;
  correlationId?: string;
  error?: string;
}

/**
 * Active request cancellation tokens
 */
const activeCancelTokens = new Map<string, CancelTokenSource>();

/**
 * Active request metadata for tracking
 */
const activeRequests = new Map<string, RequestMetadata>();

/**
 * Performance metrics storage
 */
const performanceMetrics: Array<{
  url: string;
  method: string;
  duration: number;
  status: number;
  timestamp: number;
}> = [];

/**
 * Generate a unique request ID
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Get or generate correlation ID from headers or create new one
 */
function getCorrelationId(headers?: Record<string, string>): string {
  return headers?.['X-Correlation-ID'] || `corr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Sanitize data for logging (remove sensitive information)
 */
function sanitizeForLogging(data: any): any {
  if (!data) return data;

  const sensitiveKeys = [
    'password',
    'token',
    'authorization',
    'auth',
    'secret',
    'apikey',
    'api_key',
    'accesstoken',
    'access_token',
    'refreshtoken',
    'refresh_token',
    'idtoken',
    'id_token',
    'creditcard',
    'credit_card',
    'cvv',
    'ssn',
  ];

  if (typeof data === 'string') {
    return data.length > 100 ? `${data.substring(0, 100)}... [truncated]` : data;
  }

  if (Array.isArray(data)) {
    return data.map(item => sanitizeForLogging(item));
  }

  if (typeof data === 'object') {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(data)) {
      const lowerKey = key.toLowerCase();
      if (sensitiveKeys.some(sensitive => lowerKey.includes(sensitive))) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object') {
        sanitized[key] = sanitizeForLogging(value);
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }

  return data;
}

/**
 * Log request details (when debug logging is enabled)
 */
function logRequest(config: RetryConfig): void {
  if (!env.ENABLE_DEBUG_LOGS) return;

  const logData: SanitizedLogData = {
    method: config.method?.toUpperCase(),
    url: config.url,
    requestId: config._requestId,
    correlationId: config._correlationId,
  };

  console.log('[API Request]', logData);
}

/**
 * Log response details (when debug logging is enabled)
 */
function logResponse(response: AxiosResponse, duration: number): void {
  if (!env.ENABLE_DEBUG_LOGS) return;

  const config = response.config as RetryConfig;
  const logData: SanitizedLogData = {
    method: config.method?.toUpperCase(),
    url: config.url,
    status: response.status,
    duration,
    requestId: config._requestId,
    correlationId: config._correlationId,
  };

  console.log('[API Response]', logData);
}

/**
 * Log error details (when debug logging is enabled)
 */
function logError(error: AxiosError, duration?: number): void {
  if (!env.ENABLE_DEBUG_LOGS) return;

  const config = error.config as RetryConfig;
  const logData: SanitizedLogData = {
    method: config?.method?.toUpperCase(),
    url: config?.url,
    status: error.response?.status,
    duration,
    requestId: config?._requestId,
    correlationId: config?._correlationId,
    error: error.message,
  };

  console.error('[API Error]', logData);
}

/**
 * Track performance metrics
 */
function trackPerformance(
  url: string,
  method: string,
  duration: number,
  status: number
): void {
  performanceMetrics.push({
    url,
    method,
    duration,
    status,
    timestamp: Date.now(),
  });

  // Keep only last 100 metrics to prevent memory issues
  if (performanceMetrics.length > 100) {
    performanceMetrics.shift();
  }

  // Log slow requests
  if (duration > 3000 && env.ENABLE_DEBUG_LOGS) {
    console.warn('[API Performance]', {
      url,
      method,
      duration,
      message: 'Slow request detected',
    });
  }
}

/**
 * Get performance metrics summary
 */
export function getPerformanceMetrics(): {
  averageDuration: number;
  slowestRequest: { url: string; duration: number } | null;
  totalRequests: number;
} {
  if (performanceMetrics.length === 0) {
    return {
      averageDuration: 0,
      slowestRequest: null,
      totalRequests: 0,
    };
  }

  const totalDuration = performanceMetrics.reduce((sum, m) => sum + m.duration, 0);
  const slowest = performanceMetrics.reduce((max, m) => 
    m.duration > max.duration ? m : max
  );

  return {
    averageDuration: totalDuration / performanceMetrics.length,
    slowestRequest: { url: slowest.url, duration: slowest.duration },
    totalRequests: performanceMetrics.length,
  };
}

// Create Axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: env.API_BASE_URL,
  timeout: env.API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Flag to prevent multiple refresh attempts
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });

  failedQueue = [];
};

// Request Interceptor
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const retryConfig = config as RetryConfig;

    // Generate request ID for tracing
    if (!retryConfig._requestId) {
      retryConfig._requestId = generateRequestId();
    }

    // Get or generate correlation ID for distributed tracing
    if (!retryConfig._correlationId) {
      retryConfig._correlationId = getCorrelationId(config.headers as Record<string, string>);
    }

    // Track request start time for performance monitoring
    retryConfig._startTime = Date.now();

    // Store request metadata
    activeRequests.set(retryConfig._requestId, {
      requestId: retryConfig._requestId,
      correlationId: retryConfig._correlationId,
      startTime: retryConfig._startTime,
      method: config.method?.toUpperCase() || 'GET',
      url: config.url || '',
    });

    // Get access token from Amplify (this ensures we always have the latest token)
    const accessToken = await getAccessToken();

    // Add access token to Authorization header
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    // Add request ID header for backend tracing
    config.headers['X-Request-ID'] = retryConfig._requestId;

    // Add correlation ID header for distributed tracing
    config.headers['X-Correlation-ID'] = retryConfig._correlationId;

    // Add request timestamp for debugging
    if (env.ENABLE_DEBUG_LOGS) {
      config.headers['X-Request-Time'] = new Date().toISOString();
    }

    // Add cache control headers if not present
    if (!config.headers['Cache-Control']) {
      config.headers['Cache-Control'] = 'no-cache';
    }

    // Log request details
    logRequest(retryConfig);

    return config;
  },
  (error: AxiosError) => {
    logError(error);
    return Promise.reject(error);
  }
);

// Response Interceptor
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    const config = response.config as RetryConfig;

    // Calculate request duration
    const duration = config._startTime ? Date.now() - config._startTime : 0;

    // Track performance metrics
    if (config.url && config.method) {
      trackPerformance(
        config.url,
        config.method.toUpperCase(),
        duration,
        response.status
      );
    }

    // Log response details
    logResponse(response, duration);

    // Clean up request metadata
    if (config._requestId) {
      activeRequests.delete(config._requestId);
    }

    // Handle cache headers if present
    const cacheControl = response.headers['cache-control'];
    if (cacheControl && env.ENABLE_DEBUG_LOGS) {
      console.log('[API Cache]', {
        url: config.url,
        cacheControl,
        requestId: config._requestId,
      });
    }

    // Transform response data if needed
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryConfig;

    // Calculate request duration
    const duration = originalRequest?._startTime 
      ? Date.now() - originalRequest._startTime 
      : undefined;

    // Log error details
    logError(error, duration);

    // Track failed request metrics
    if (originalRequest?.url && originalRequest?.method && error.response) {
      trackPerformance(
        originalRequest.url,
        originalRequest.method.toUpperCase(),
        duration || 0,
        error.response.status
      );
    }

    // Clean up request metadata
    if (originalRequest?._requestId) {
      activeRequests.delete(originalRequest._requestId);
    }

    // Ensure we have a valid config object
    if (!originalRequest) {
      return Promise.reject(error);
    }

    // Handle 401 Unauthorized errors
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return apiClient(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Attempt to refresh the token using Amplify
        const newTokens = await refreshAuthTokens();

        // Update the original request with new token
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newTokens.accessToken}`;
        }

        processQueue(null, newTokens.accessToken);
        isRefreshing = false;

        // Retry the original request
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Refresh failed, sign out user
        processQueue(refreshError as Error, null);
        await signOutUser();
        isRefreshing = false;
        return Promise.reject(refreshError);
      }
    }

    // Handle retryable errors (network errors, timeouts, 5xx errors)
    if (shouldRetry(error) && !originalRequest._retry) {
      const retryCount = originalRequest._retryCount || 0;

      if (retryCount < env.API_MAX_RETRIES) {
        originalRequest._retryCount = retryCount + 1;

        // Calculate exponential backoff delay
        const delay = calculateRetryDelay(retryCount);

        if (env.ENABLE_DEBUG_LOGS) {
          console.log('[API Retry]', {
            url: originalRequest.url,
            attempt: retryCount + 1,
            maxRetries: env.API_MAX_RETRIES,
            delay,
            requestId: originalRequest._requestId,
          });
        }

        // Wait before retrying
        await new Promise((resolve) => setTimeout(resolve, delay));

        // Retry the request
        return apiClient(originalRequest);
      }
    }

    // Handle other error responses
    return Promise.reject(error);
  }
);

/**
 * Determine if an error should be retried
 */
function shouldRetry(error: AxiosError): boolean {
  // Don't retry if no response (network error) or timeout
  if (!error.response) {
    return error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK';
  }

  // Retry on 5xx server errors
  const status = error.response.status;
  return status >= 500 && status < 600;
}

/**
 * Calculate retry delay with exponential backoff
 */
function calculateRetryDelay(retryCount: number): number {
  const baseDelay = env.API_RETRY_DELAY;
  const exponentialDelay = baseDelay * Math.pow(2, retryCount);
  // Add jitter to prevent thundering herd
  const jitter = Math.random() * 1000;
  return Math.min(exponentialDelay + jitter, 10000); // Max 10 seconds
}

/**
 * Create a cancel token for a request
 */
export function createCancelToken(requestId: string): CancelTokenSource {
  const source = axios.CancelToken.source();
  activeCancelTokens.set(requestId, source);
  return source;
}

/**
 * Cancel a specific request by ID
 */
export function cancelRequest(requestId: string, message?: string): void {
  const source = activeCancelTokens.get(requestId);
  if (source) {
    source.cancel(message || 'Request cancelled by user');
    activeCancelTokens.delete(requestId);
  }
}

/**
 * Cancel all active requests
 */
export function cancelAllRequests(message?: string): void {
  activeCancelTokens.forEach((source) => {
    source.cancel(message || 'All requests cancelled');
  });
  activeCancelTokens.clear();
}

/**
 * Check if an error is a cancellation error
 */
export function isCancelError(error: unknown): boolean {
  return axios.isCancel(error);
}

/**
 * Get active request count
 */
export function getActiveRequestCount(): number {
  return activeRequests.size;
}

/**
 * Get active request details
 */
export function getActiveRequests(): RequestMetadata[] {
  return Array.from(activeRequests.values());
}

/**
 * Clear performance metrics
 */
export function clearPerformanceMetrics(): void {
  performanceMetrics.length = 0;
}

export default apiClient;
