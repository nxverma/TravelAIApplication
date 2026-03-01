# API Client Service

## Overview

The API client service provides a fully-configured Axios instance with advanced features including authentication, automatic token refresh, retry logic with exponential backoff, and request cancellation support.

## Features

### 1. Authentication Integration
- Automatically adds JWT access tokens to all requests via Authorization header
- Integrates with AWS Amplify authentication service
- Retrieves fresh tokens on every request to ensure validity

### 2. Automatic Token Refresh
- Intercepts 401 Unauthorized responses
- Automatically refreshes expired tokens using Amplify
- Queues concurrent requests during token refresh to prevent multiple refresh attempts
- Retries failed requests with new tokens
- Signs out user if token refresh fails

### 3. Retry Logic with Exponential Backoff
- Automatically retries failed requests for:
  - Network errors (ERR_NETWORK)
  - Timeout errors (ECONNABORTED)
  - Server errors (5xx status codes)
- Implements exponential backoff with jitter to prevent thundering herd
- Configurable maximum retry attempts (default: 3)
- Does NOT retry client errors (4xx except 401)

### 4. Request Cancellation
- Create cancel tokens for individual requests
- Cancel specific requests by ID
- Cancel all active requests at once
- Helper function to identify cancellation errors

### 5. Configuration
- Centralized environment configuration via `env.ts`
- Configurable base URL, timeout, retry settings
- Debug logging support (controlled by environment)

## Usage

### Basic Usage

```typescript
import apiClient from './services/api';

// GET request
const response = await apiClient.get('/users');

// POST request
const newUser = await apiClient.post('/users', {
  name: 'John Doe',
  email: 'john@example.com'
});

// PUT request
const updated = await apiClient.put('/users/123', {
  name: 'Jane Doe'
});

// DELETE request
await apiClient.delete('/users/123');
```

### Request Cancellation

```typescript
import apiClient, { createCancelToken, cancelRequest, isCancelError } from './services/api';

// Create a cancel token for a request
const source = createCancelToken('search-request');

try {
  const response = await apiClient.get('/search', {
    params: { q: 'hotels' },
    cancelToken: source.token
  });
} catch (error) {
  if (isCancelError(error)) {
    console.log('Request was cancelled');
  } else {
    console.error('Request failed:', error);
  }
}

// Cancel the request from elsewhere
cancelRequest('search-request', 'User navigated away');
```

### Cancel All Requests

```typescript
import { cancelAllRequests } from './services/api';

// Cancel all active requests (useful on logout or navigation)
cancelAllRequests('User logged out');
```

### Error Handling

```typescript
import apiClient from './services/api';
import { AxiosError } from 'axios';

try {
  const response = await apiClient.get('/data');
} catch (error) {
  if (error instanceof AxiosError) {
    if (error.response) {
      // Server responded with error status
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
    } else if (error.code === 'ERR_NETWORK') {
      // Network error
      console.error('Network error - check connection');
    } else if (error.code === 'ECONNABORTED') {
      // Timeout
      console.error('Request timed out');
    }
  }
}
```

## Configuration

The API client is configured via environment variables in `.env` files:

```env
# API Configuration
VITE_API_BASE_URL=https://api.example.com
VITE_API_TIMEOUT=30000
VITE_API_MAX_RETRIES=3
VITE_API_RETRY_DELAY=1000

# Debug
VITE_ENABLE_DEBUG_LOGS=false
```

### Configuration Options

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_BASE_URL` | Base URL for all API requests | Required |
| `VITE_API_TIMEOUT` | Request timeout in milliseconds | 30000 |
| `VITE_API_MAX_RETRIES` | Maximum number of retry attempts | 3 |
| `VITE_API_RETRY_DELAY` | Base delay for exponential backoff (ms) | 1000 |
| `VITE_ENABLE_DEBUG_LOGS` | Enable debug logging | false |

## Retry Behavior

### Retry Conditions
The client will automatically retry requests when:
- Network errors occur (no response received)
- Request times out
- Server returns 5xx status code

### Retry Strategy
- **Exponential Backoff**: Delay doubles with each retry (1s, 2s, 4s)
- **Jitter**: Random delay (0-1s) added to prevent thundering herd
- **Max Delay**: Capped at 10 seconds
- **Max Retries**: Configurable (default: 3 attempts)

### Non-Retryable Errors
The following errors will NOT be retried:
- 4xx client errors (except 401 which triggers token refresh)
- Cancelled requests
- Invalid configuration errors

## Token Refresh Flow

```
1. Request fails with 401 Unauthorized
2. Check if token refresh is already in progress
   - If yes: Queue this request
   - If no: Start token refresh
3. Call Amplify refreshAuthTokens()
4. If refresh succeeds:
   - Update Authorization header with new token
   - Retry original request
   - Process queued requests with new token
5. If refresh fails:
   - Sign out user
   - Reject all queued requests
```

## Request Interceptor Flow

```
1. Get access token from Amplify
2. Add Authorization header: Bearer <token>
3. Add debug headers if enabled
4. Send request
```

## Response Interceptor Flow

```
1. Receive response
2. If 401 error:
   - Attempt token refresh
   - Retry request with new token
3. If retryable error (network, timeout, 5xx):
   - Check retry count < max retries
   - Calculate exponential backoff delay
   - Wait and retry request
4. If non-retryable error:
   - Reject with error
```

## Testing

The API client includes comprehensive unit tests covering:
- Request interceptor (Authorization header)
- Response interceptor (token refresh)
- Retry logic (network errors, server errors, max retries)
- Request cancellation
- Error handling
- Configuration

Run tests:
```bash
npm test -- src/services/api.test.ts
```

## Best Practices

### 1. Use Request Cancellation for Search/Autocomplete
```typescript
let currentSearchToken: string | null = null;

async function search(query: string) {
  // Cancel previous search
  if (currentSearchToken) {
    cancelRequest(currentSearchToken);
  }
  
  // Create new token
  currentSearchToken = `search-${Date.now()}`;
  const source = createCancelToken(currentSearchToken);
  
  try {
    const results = await apiClient.get('/search', {
      params: { q: query },
      cancelToken: source.token
    });
    return results.data;
  } catch (error) {
    if (!isCancelError(error)) {
      throw error;
    }
  }
}
```

### 2. Cancel Requests on Component Unmount
```typescript
import { useEffect } from 'react';
import { cancelAllRequests } from './services/api';

function MyComponent() {
  useEffect(() => {
    return () => {
      // Cancel all requests when component unmounts
      cancelAllRequests('Component unmounted');
    };
  }, []);
  
  // Component logic...
}
```

### 3. Handle Errors Gracefully
```typescript
import { handleApiError } from './services/errorHandler';

try {
  const data = await apiClient.get('/data');
} catch (error) {
  const userMessage = handleApiError(error);
  showNotification(userMessage);
}
```

### 4. Use TypeScript Types
```typescript
interface User {
  id: string;
  name: string;
  email: string;
}

const response = await apiClient.get<User>('/users/123');
const user: User = response.data;
```

## Integration with Other Services

### Auth Service
The API client integrates with `authService.ts` for:
- Getting access tokens (`getAccessToken`)
- Refreshing tokens (`refreshAuthTokens`)
- Signing out users (`signOutUser`)

### Error Handler
Use `errorHandler.ts` to convert API errors into user-friendly messages:
```typescript
import { handleApiError } from './services/errorHandler';

try {
  await apiClient.post('/bookings', bookingData);
} catch (error) {
  const message = handleApiError(error);
  toast.error(message);
}
```

## Troubleshooting

### Issue: Requests are not being retried
- Check that the error is retryable (network error, timeout, or 5xx)
- Verify `API_MAX_RETRIES` is set correctly
- Check console logs for retry attempts (enable debug logs)

### Issue: Token refresh loop
- Ensure refresh token is valid
- Check that Amplify is configured correctly
- Verify Cognito User Pool settings

### Issue: Requests timing out
- Increase `API_TIMEOUT` in environment config
- Check network connectivity
- Verify API server is responding

### Issue: CORS errors
- Ensure API Gateway has correct CORS configuration
- Check that API_BASE_URL matches the API domain
- Verify credentials are being sent correctly

## Related Files

- `frontend/src/services/api.ts` - Main API client implementation
- `frontend/src/services/api.test.ts` - Unit tests
- `frontend/src/services/authService.ts` - Authentication integration
- `frontend/src/services/errorHandler.ts` - Error handling utilities
- `frontend/src/config/env.ts` - Environment configuration
