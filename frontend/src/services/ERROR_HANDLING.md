# Error Handling System

This document describes the comprehensive error handling system implemented in the Travel AI Application.

## Overview

The error handling system provides:
- User-friendly error messages for all error types
- Error categorization and severity levels
- Automatic retry logic for transient failures
- Integration with UI toast notifications
- Error logging and reporting capabilities
- Recovery suggestions for common errors

## Components

### 1. Error Handler (`errorHandler.ts`)

The core error handling module that provides utilities for processing and categorizing errors.

#### Key Functions

**`getErrorMessage(error: unknown): string`**
- Extracts user-friendly error messages from various error types
- Handles Axios errors, network errors, and HTTP status codes
- Returns appropriate messages for all scenarios

**`getErrorInfo(error: unknown): ErrorInfo`**
- Returns comprehensive error information including:
  - Message
  - Category (authentication, network, validation, server, client, unknown)
  - Severity (low, medium, high, critical)
  - Status code
  - Error code
  - Retryability
  - Timestamp

**`logError(error: unknown, context?: string): void`**
- Logs errors to console based on severity
- Includes context information (user agent, URL, timestamp)
- Can be extended to send to external logging services (CloudWatch, Sentry)

**`handleErrorWithNotification(error: unknown, context?: string, addToast?: Function): ErrorInfo`**
- Handles error and displays UI notification
- Integrates with the UI store's toast system
- Returns error information for further processing

**`getRecoverySuggestion(error: unknown): string | null`**
- Provides actionable recovery suggestions for common errors
- Helps users understand what to do next

#### Error Categories

```typescript
enum ErrorCategory {
  AUTHENTICATION = 'authentication',  // 401, 403
  NETWORK = 'network',                // Network errors, timeouts
  VALIDATION = 'validation',          // 400, 422
  SERVER = 'server',                  // 5xx errors
  CLIENT = 'client',                  // Other 4xx errors
  UNKNOWN = 'unknown',                // Unclassified errors
}
```

#### Error Severity Levels

```typescript
enum ErrorSeverity {
  LOW = 'low',          // Network issues (retryable)
  MEDIUM = 'medium',    // Validation errors, rate limiting
  HIGH = 'high',        // Client errors (404, 409)
  CRITICAL = 'critical', // Auth failures, server errors
}
```

### 2. API Client (`api.ts`)

The Axios client with built-in retry logic and error handling.

#### Retry Logic

- **Automatic Retries**: Network errors, timeouts, and 5xx errors are automatically retried
- **Exponential Backoff**: Retry delays increase exponentially (1s, 2s, 4s, etc.)
- **Jitter**: Random delay added to prevent thundering herd
- **Max Retries**: Configurable (default: 3 retries)
- **Max Delay**: Capped at 10 seconds

#### Token Refresh

- Automatically refreshes expired tokens on 401 errors
- Queues failed requests during token refresh
- Signs out user if refresh fails

#### Request Cancellation

- Support for canceling individual requests
- Support for canceling all active requests
- Useful for cleanup on component unmount

### 3. Error Utils (`errorUtils.ts`)

Helper utilities for integrating error handling with React components.

**`handleApiError(error: unknown, context?: string): void`**
- Convenience function that integrates with UI store
- Shows error toast notification
- Shows recovery suggestion for retryable errors

**`createErrorHandler(): Function`**
- Creates an error handler function for use in components
- Simplifies error handling in React components

## Usage Examples

### Basic Error Handling

```typescript
import { handleApiError } from '../utils/errorUtils';

try {
  const response = await apiClient.get('/bookings');
  // Handle success
} catch (error) {
  handleApiError(error, 'Fetching bookings');
}
```

### Using Error Handler in Components

```typescript
import { createErrorHandler } from '../utils/errorUtils';

function MyComponent() {
  const handleError = createErrorHandler();

  const fetchData = async () => {
    try {
      const response = await apiClient.get('/data');
      // Handle success
    } catch (error) {
      handleError(error, 'Fetching data');
    }
  };

  return <button onClick={fetchData}>Fetch Data</button>;
}
```

### Manual Error Processing

```typescript
import { getErrorInfo, getRecoverySuggestion } from '../services/errorHandler';

try {
  await apiClient.post('/bookings', data);
} catch (error) {
  const errorInfo = getErrorInfo(error);
  
  console.log('Error category:', errorInfo.category);
  console.log('Error severity:', errorInfo.severity);
  console.log('Is retryable:', errorInfo.retryable);
  
  const suggestion = getRecoverySuggestion(error);
  if (suggestion) {
    console.log('Recovery suggestion:', suggestion);
  }
}
```

### Request Cancellation

```typescript
import apiClient, { createCancelToken, cancelRequest } from '../services/api';

// Create cancel token
const source = createCancelToken('search-request');

// Make request with cancel token
apiClient.get('/search', {
  cancelToken: source.token,
});

// Cancel request
cancelRequest('search-request', 'User navigated away');
```

## Error Messages

### HTTP Status Codes

| Status | Message |
|--------|---------|
| 400 | Invalid request. Please check your input. |
| 401 | Authentication required. Please login. |
| 403 | Access denied. You do not have permission. |
| 404 | Resource not found. |
| 409 | Conflict. The resource already exists. |
| 429 | Too many requests. Please try again later. |
| 500 | Server error. Please try again later. |
| 503 | Service unavailable. Please try again later. |

### Network Errors

| Error Code | Message |
|------------|---------|
| ERR_NETWORK | Network error. Please check your connection. |
| ECONNABORTED | Request timeout. Please try again. |

## Recovery Suggestions

The system provides actionable recovery suggestions for common errors:

- **401 Unauthorized**: "Please log in again to continue."
- **403 Forbidden**: "You do not have permission to perform this action. Contact support if you believe this is an error."
- **404 Not Found**: "The requested resource was not found. Please check the URL or try again."
- **429 Too Many Requests**: "You have made too many requests. Please wait a moment and try again."
- **Network Error**: "Please check your internet connection and try again."
- **Timeout**: "The request took too long. Please try again."
- **5xx Server Error**: "Our servers are experiencing issues. Please try again in a few moments."

## Configuration

Error handling behavior can be configured via environment variables:

```typescript
// .env
API_MAX_RETRIES=3        # Maximum number of retries
API_RETRY_DELAY=1000     # Base retry delay in milliseconds
API_TIMEOUT=30000        # Request timeout in milliseconds
```

## Testing

Comprehensive unit tests are provided for all error handling functionality:

- `errorHandler.test.ts`: Tests for error handler functions
- `api.test.ts`: Tests for API client and retry logic
- `errorUtils.test.ts`: Tests for error utility functions

Run tests:
```bash
npm test -- errorHandler.test.ts --run
npm test -- api.test.ts --run
npm test -- errorUtils.test.ts --run
```

## Best Practices

1. **Always use error handling**: Wrap API calls in try-catch blocks
2. **Provide context**: Include context string when handling errors
3. **Use error utilities**: Use `handleApiError` for consistent error handling
4. **Don't swallow errors**: Always log or display errors to users
5. **Test error scenarios**: Write tests for error handling paths
6. **Monitor errors**: Extend `logError` to send to monitoring services

## Future Enhancements

- Integration with external logging services (CloudWatch, Sentry)
- Error analytics and reporting dashboard
- Custom error recovery strategies per endpoint
- Error boundary components for React
- Offline error queue for network failures
- User feedback collection on errors
