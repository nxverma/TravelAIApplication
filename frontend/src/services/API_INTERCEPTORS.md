# API Client Interceptors

## Overview

The API client includes comprehensive request and response interceptors that provide authentication, logging, performance tracking, distributed tracing, and error handling capabilities.

## Request Interceptor Features

### 1. Authentication
- Automatically retrieves and adds access token from AWS Amplify
- Adds `Authorization: Bearer <token>` header to all requests
- Ensures the latest token is always used

### 2. Request ID Generation
- Generates unique request ID for each request
- Format: `req_<timestamp>_<random>`
- Added as `X-Request-ID` header
- Enables request tracing across the system

### 3. Correlation ID Propagation
- Generates or preserves correlation ID for distributed tracing
- Format: `corr_<timestamp>_<random>` (if not provided)
- Added as `X-Correlation-ID` header
- Allows tracking requests across multiple services

### 4. Performance Tracking
- Records request start time (`_startTime`)
- Enables duration calculation in response interceptor
- Tracks slow requests (>3 seconds)

### 5. Cache Control
- Adds `Cache-Control: no-cache` header by default
- Can be overridden per request
- Ensures fresh data from API

### 6. Debug Logging
- Adds `X-Request-Time` header when debug logs enabled
- Logs sanitized request details (removes sensitive data)
- Controlled by `ENABLE_DEBUG_LOGS` environment variable

### 7. Request Metadata Tracking
- Stores active request metadata in memory
- Tracks: requestId, correlationId, startTime, method, url
- Enables monitoring of in-flight requests

## Response Interceptor Features

### 1. Performance Metrics
- Calculates request duration
- Tracks metrics for last 100 requests
- Provides:
  - Average duration
  - Slowest request
  - Total request count
- Warns about slow requests (>3 seconds)

### 2. Token Refresh on 401
- Automatically refreshes expired tokens
- Queues concurrent requests during refresh
- Retries original request with new token
- Signs out user if refresh fails
- Prevents multiple simultaneous refresh attempts

### 3. Retry Logic with Exponential Backoff
- Retries network errors and 5xx server errors
- Maximum retries: 3 (configurable via `API_MAX_RETRIES`)
- Exponential backoff with jitter
- Base delay: 1000ms (configurable via `API_RETRY_DELAY`)
- Max delay: 10 seconds
- Preserves correlation ID across retries

### 4. Cache Header Handling
- Logs cache-control headers when debug enabled
- Helps identify caching behavior
- Useful for debugging cache-related issues

### 5. Request Cleanup
- Removes completed requests from active tracking
- Cleans up on both success and error
- Prevents memory leaks

### 6. Debug Logging
- Logs response status, duration, and metadata
- Logs errors with full context
- Sanitizes sensitive data before logging

## Data Sanitization

The interceptors automatically sanitize sensitive data before logging:

### Sensitive Keys (Redacted)
- password
- token
- authorization
- auth
- secret
- apikey / api_key
- accesstoken / access_token
- refreshtoken / refresh_token
- idtoken / id_token
- creditcard / credit_card
- cvv
- ssn

### Sanitization Rules
- Sensitive keys are replaced with `[REDACTED]`
- Long strings (>100 chars) are truncated
- Nested objects are recursively sanitized
- Arrays are sanitized element by element

## Exported Functions

### Performance Monitoring

```typescript
// Get performance metrics summary
const metrics = getPerformanceMetrics();
console.log(metrics.averageDuration); // Average request duration in ms
console.log(metrics.slowestRequest);  // { url: string, duration: number }
console.log(metrics.totalRequests);   // Total tracked requests

// Clear performance metrics
clearPerformanceMetrics();
```

### Active Request Tracking

```typescript
// Get count of active requests
const count = getActiveRequestCount();

// Get details of all active requests
const requests = getActiveRequests();
// Returns: Array<{ requestId, correlationId, startTime, method, url }>
```

### Request Cancellation

```typescript
// Create cancel token for a request
const source = createCancelToken('my-request-id');
apiClient.get('/data', { cancelToken: source.token });

// Cancel specific request
cancelRequest('my-request-id', 'User cancelled');

// Cancel all active requests
cancelAllRequests('Cleanup on logout');

// Check if error is cancellation
if (isCancelError(error)) {
  console.log('Request was cancelled');
}
```

## Usage Examples

### Basic Request with Tracing

```typescript
// Request automatically includes:
// - Authorization header
// - X-Request-ID header
// - X-Correlation-ID header
// - Cache-Control header
const response = await apiClient.get('/api/trips');
```

### Custom Correlation ID

```typescript
// Preserve correlation ID across multiple requests
const correlationId = 'user-action-123';
await apiClient.get('/api/trips', {
  headers: { 'X-Correlation-ID': correlationId }
});
await apiClient.post('/api/bookings', data, {
  headers: { 'X-Correlation-ID': correlationId }
});
```

### Monitoring Performance

```typescript
// Make some requests
await apiClient.get('/api/search');
await apiClient.get('/api/recommendations');

// Check performance
const metrics = getPerformanceMetrics();
if (metrics.averageDuration > 2000) {
  console.warn('API is slow:', metrics);
}
```

### Tracking Active Requests

```typescript
// Start a long-running request
const promise = apiClient.get('/api/large-dataset');

// Check active requests
console.log('Active requests:', getActiveRequestCount());
console.log('Details:', getActiveRequests());

// Wait for completion
await promise;

// Verify cleanup
console.log('Active requests:', getActiveRequestCount()); // Should be 0
```

## Configuration

Interceptor behavior is controlled by environment variables:

```typescript
// .env file
VITE_API_BASE_URL=https://api.example.com
VITE_API_TIMEOUT=30000
VITE_API_MAX_RETRIES=3
VITE_API_RETRY_DELAY=1000
VITE_ENABLE_DEBUG_LOGS=false
```

## Error Handling

### Automatic Retry
- Network errors (ERR_NETWORK, ECONNABORTED)
- Server errors (5xx status codes)
- Up to 3 retries with exponential backoff

### No Retry
- Client errors (4xx except 401)
- Cancelled requests
- After max retries exceeded

### Token Refresh
- 401 errors trigger automatic token refresh
- Original request retried with new token
- User signed out if refresh fails

## Performance Considerations

### Memory Management
- Performance metrics limited to last 100 requests
- Active request tracking cleaned up automatically
- Cancel tokens removed after use

### Logging Overhead
- Debug logging only when `ENABLE_DEBUG_LOGS=true`
- Sanitization only performed when logging
- Minimal impact on production performance

## Best Practices

1. **Enable debug logs in development**
   ```typescript
   VITE_ENABLE_DEBUG_LOGS=true
   ```

2. **Use correlation IDs for user actions**
   ```typescript
   const correlationId = `user-${userId}-${Date.now()}`;
   ```

3. **Monitor performance metrics**
   ```typescript
   setInterval(() => {
     const metrics = getPerformanceMetrics();
     if (metrics.averageDuration > 2000) {
       // Alert or log slow API
     }
   }, 60000);
   ```

4. **Cancel requests on component unmount**
   ```typescript
   useEffect(() => {
     const source = createCancelToken('my-request');
     apiClient.get('/data', { cancelToken: source.token });
     
     return () => cancelRequest('my-request');
   }, []);
   ```

5. **Clear metrics periodically**
   ```typescript
   // Clear old metrics every hour
   setInterval(clearPerformanceMetrics, 3600000);
   ```

## Testing

The interceptors are fully tested with comprehensive unit tests covering:
- Request header injection
- Response handling
- Token refresh flow
- Retry logic
- Performance tracking
- Active request tracking
- Correlation ID propagation
- Error handling
- Cache control

See `api.test.ts` for complete test coverage.

## Troubleshooting

### Requests are slow
1. Check performance metrics: `getPerformanceMetrics()`
2. Enable debug logs to see request/response times
3. Look for slow requests in console warnings

### Token refresh not working
1. Verify Amplify configuration
2. Check `authService.refreshAuthTokens()` implementation
3. Enable debug logs to see 401 handling

### Requests not being tracked
1. Ensure requests complete (success or error)
2. Check for memory leaks with `getActiveRequestCount()`
3. Verify cleanup in response interceptor

### Correlation IDs not propagating
1. Check request headers in network tab
2. Verify backend accepts `X-Correlation-ID` header
3. Enable debug logs to see correlation IDs

## Related Files

- `api.ts` - Main API client implementation
- `api.test.ts` - Comprehensive unit tests
- `authService.ts` - Authentication service
- `errorHandler.ts` - Error handling utilities
- `env.ts` - Environment configuration
