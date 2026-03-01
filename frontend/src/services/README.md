# API Services

This directory contains the API client configuration and service modules for communicating with the backend API.

## Overview

The API client is built using Axios with custom interceptors for:

- Automatic JWT token injection
- Token refresh on 401 errors
- Error handling and transformation
- Request/response logging

## Structure

```
services/
├── api.ts                      # Main Axios instance with interceptors
├── types.ts                    # TypeScript types for API requests/responses
├── errorHandler.ts             # Error handling utilities
├── authService.ts              # Authentication endpoints
├── searchService.ts            # Search endpoints
├── bookingService.ts           # Booking endpoints
├── recommendationService.ts    # Recommendation endpoints
├── notificationService.ts      # Notification endpoints
├── index.ts                    # Exports all services
└── README.md                   # This file
```

## Configuration

### Environment Variables

Set the following environment variables in your `.env` file:

```env
VITE_API_BASE_URL=https://api.example.com
VITE_API_TIMEOUT=30000
```

### Base Configuration

The API client is configured with:

- Base URL from environment variable
- 30-second timeout
- JSON content type headers
- Request/response interceptors

## Request Interceptor

The request interceptor automatically:

1. Adds JWT access token to `Authorization` header
2. Adds `X-Request-Time` header for debugging
3. Retrieves tokens from Zustand auth store

```typescript
// Tokens are automatically added to requests
const response = await apiClient.get('/bookings');
// Authorization: Bearer <access-token>
```

## Response Interceptor

The response interceptor handles:

1. **Token Refresh**: Automatically refreshes expired tokens on 401 errors
2. **Request Retry**: Retries failed requests after token refresh
3. **Queue Management**: Queues concurrent requests during token refresh
4. **Logout**: Logs out user if token refresh fails

### Token Refresh Flow

```
1. Request fails with 401 Unauthorized
2. Interceptor checks if token refresh is already in progress
3. If not, attempts to refresh token using refresh token
4. Updates tokens in auth store
5. Retries original request with new access token
6. If refresh fails, logs out user
```

## Services

### Auth Service

Handles user authentication:

```typescript
import { authService } from '@/services';

// Register
const { user, tokens } = await authService.register({
  email: 'user@example.com',
  password: 'password123',
  name: 'John Doe',
});

// Login
const { user, tokens } = await authService.login({
  email: 'user@example.com',
  password: 'password123',
});

// Logout
await authService.logout();

// Request password reset
await authService.requestPasswordReset({
  email: 'user@example.com',
});

// Confirm password reset
await authService.confirmPasswordReset({
  token: 'reset-token',
  newPassword: 'newpassword123',
});
```

### Search Service

Handles travel search:

```typescript
import { searchService } from '@/services';

// Search destinations
const { results, total } = await searchService.search({
  query: 'beach vacation',
  filters: {
    budget: 'medium',
    duration: '7-days',
    region: 'caribbean',
  },
  page: 1,
  pageSize: 20,
});

// Get search suggestions
const { suggestions } = await searchService.getSuggestions({
  query: 'par',
  limit: 5,
});
```

### Booking Service

Handles booking operations:

```typescript
import { bookingService } from '@/services';

// Create booking
const { booking, paymentUrl } = await bookingService.createBooking({
  type: 'hotel',
  details: {
    destination: 'Paris',
    startDate: '2024-06-01',
    endDate: '2024-06-07',
    travelers: 2,
    totalCost: 1500,
  },
  paymentMethod: 'credit_card',
});

// Get booking
const booking = await bookingService.getBooking('booking-123');

// Get all bookings
const { data, total } = await bookingService.getBookings({
  status: 'confirmed',
  page: 1,
  pageSize: 10,
});

// Update booking
const updatedBooking = await bookingService.updateBooking('booking-123', {
  details: { travelers: 3 },
});

// Cancel booking
const cancelledBooking = await bookingService.cancelBooking('booking-123');
```

### Recommendation Service

Handles AI recommendations:

```typescript
import { recommendationService } from '@/services';

// Get recommendations
const { recommendations } = await recommendationService.getRecommendations({
  userId: 'user-123',
  limit: 10,
});

// Generate new recommendations
const { recommendations } = await recommendationService.generateRecommendations({
  prompt: 'I want a relaxing beach vacation',
  preferences: {
    budget: 'medium',
    interests: ['beach', 'relaxation'],
  },
});
```

### Notification Service

Handles notification preferences:

```typescript
import { notificationService } from '@/services';

// Get preferences
const preferences = await notificationService.getPreferences();

// Update preferences
const updatedPreferences = await notificationService.updatePreferences({
  preferences: {
    email: true,
    sms: false,
    push: true,
    bookingConfirmations: true,
  },
});
```

## Error Handling

Use the error handler utilities to handle API errors:

```typescript
import { getErrorMessage, isAuthError, isNetworkError } from '@/services/errorHandler';

try {
  await authService.login(credentials);
} catch (error) {
  const message = getErrorMessage(error);

  if (isAuthError(error)) {
    // Handle authentication error
    console.error('Authentication failed:', message);
  } else if (isNetworkError(error)) {
    // Handle network error
    console.error('Network error:', message);
  } else {
    // Handle other errors
    console.error('Error:', message);
  }
}
```

## Testing

All services have comprehensive unit tests:

```bash
# Run all service tests
npm test src/services

# Run specific service tests
npm test src/services/authService.test.ts
npm test src/services/api.test.ts
npm test src/services/errorHandler.test.ts
```

## Best Practices

1. **Always use services**: Don't call `apiClient` directly in components
2. **Handle errors**: Use try-catch blocks and error handler utilities
3. **Type safety**: Use TypeScript types for requests and responses
4. **Loading states**: Show loading indicators during API calls
5. **Error messages**: Display user-friendly error messages
6. **Retry logic**: The interceptor handles token refresh automatically
7. **Logout on auth failure**: The interceptor logs out users on auth failures

## Example Usage in Components

```typescript
import { useState } from 'react';
import { authService, getErrorMessage } from '@/services';
import { useAuthStore } from '@/store/authStore';

function LoginForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuthStore();

  const handleSubmit = async (email: string, password: string) => {
    setLoading(true);
    setError(null);

    try {
      const { user, tokens } = await authService.login({ email, password });
      login(user, tokens);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    // Form JSX
  );
}
```

## Troubleshooting

### Token Refresh Issues

If you experience issues with token refresh:

1. Check that refresh token is stored in auth store
2. Verify refresh token endpoint is working
3. Check token expiration times
4. Review browser console for errors

### Network Errors

If you experience network errors:

1. Verify API base URL is correct
2. Check CORS configuration
3. Verify network connectivity
4. Check API server status

### 401 Errors

If you get persistent 401 errors:

1. Check that tokens are being stored correctly
2. Verify token format (Bearer prefix)
3. Check token expiration
4. Verify API authentication configuration
