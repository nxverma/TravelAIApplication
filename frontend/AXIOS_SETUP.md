# Axios Setup with Interceptors - Task 8.5

## Overview

Successfully implemented a comprehensive Axios-based API client with request/response interceptors for the Travel AI Application frontend. The implementation includes automatic JWT token management, token refresh on 401 errors, and comprehensive error handling.

## Implementation Summary

### 1. Core API Client (`src/services/api.ts`)

Created an Axios instance with:
- Base URL configuration from environment variables
- 30-second timeout
- JSON content type headers
- Request interceptor for JWT token injection
- Response interceptor for token refresh and error handling

**Key Features:**
- Automatic JWT access token injection in Authorization header
- Request timestamp tracking (X-Request-Time header)
- Automatic token refresh on 401 Unauthorized errors
- Request queuing during token refresh to prevent race conditions
- Automatic logout on refresh failure
- Integration with Zustand auth store

### 2. TypeScript Types (`src/services/types.ts`)

Defined comprehensive types for:
- API responses (ApiResponse, PaginatedResponse, ApiError)
- Authentication (Login, Register, RefreshToken, PasswordReset)
- Search (SearchRequest, SearchResponse, SearchSuggestions)
- Booking (CreateBooking, UpdateBooking, GetBookings)
- Recommendations (GetRecommendations, GenerateRecommendations)
- Notifications (NotificationPreferences)

### 3. Service Modules

Created dedicated service modules for each API domain:

#### Auth Service (`src/services/authService.ts`)
- `register()` - User registration
- `login()` - User authentication
- `refreshToken()` - Token refresh
- `logout()` - User logout
- `requestPasswordReset()` - Password reset request
- `confirmPasswordReset()` - Password reset confirmation

#### Search Service (`src/services/searchService.ts`)
- `search()` - Travel destination search
- `getSuggestions()` - Search suggestions

#### Booking Service (`src/services/bookingService.ts`)
- `createBooking()` - Create new booking
- `getBooking()` - Get booking by ID
- `getBookings()` - Get all bookings with pagination
- `updateBooking()` - Update booking details
- `cancelBooking()` - Cancel booking

#### Recommendation Service (`src/services/recommendationService.ts`)
- `getRecommendations()` - Get personalized recommendations
- `generateRecommendations()` - Generate new recommendations

#### Notification Service (`src/services/notificationService.ts`)
- `getPreferences()` - Get notification preferences
- `updatePreferences()` - Update notification preferences

### 4. Error Handling (`src/services/errorHandler.ts`)

Utility functions for error handling:
- `getErrorMessage()` - Extract user-friendly error messages
- `isAuthError()` - Check if error is authentication-related
- `isNetworkError()` - Check if error is network-related
- `isValidationError()` - Check if error is validation-related

Handles various error scenarios:
- Network errors (ERR_NETWORK, ECONNABORTED)
- HTTP status codes (400, 401, 403, 404, 409, 429, 500, 503)
- API error responses with custom messages
- Generic error fallbacks

### 5. Environment Configuration

Updated `.env.example` with:
```env
VITE_API_BASE_URL=https://api.example.com
VITE_API_TIMEOUT=30000
```

### 6. Comprehensive Testing

Created test suites with 46 passing tests:

#### API Client Tests (`api.test.ts`) - 10 tests
- Request interceptor adds Authorization header
- Request interceptor handles missing tokens
- Request interceptor adds timestamp header
- Response interceptor refreshes tokens on 401
- Response interceptor handles missing refresh token
- Response interceptor handles refresh failure
- Error handling for network, timeout, 404, and 500 errors

#### Error Handler Tests (`errorHandler.test.ts`) - 24 tests
- Extract messages from API errors
- Handle all HTTP status codes
- Handle network and timeout errors
- Identify auth, network, and validation errors
- Handle generic and unknown errors

#### Auth Service Tests (`authService.test.ts`) - 12 tests
- Register user successfully
- Login user successfully
- Refresh token successfully
- Logout user successfully
- Request password reset
- Confirm password reset
- Handle errors for all operations

### 7. Documentation

Created comprehensive README (`src/services/README.md`) covering:
- Architecture overview
- Configuration instructions
- Request/response interceptor details
- Token refresh flow
- Service usage examples
- Error handling patterns
- Testing instructions
- Best practices
- Troubleshooting guide

## Token Refresh Flow

```
1. API request fails with 401 Unauthorized
2. Response interceptor catches the error
3. Checks if token refresh is already in progress
   - If yes: Queue the request
   - If no: Start refresh process
4. Attempts to refresh token using refresh token
5. On success:
   - Updates tokens in auth store
   - Processes queued requests
   - Retries original request with new token
6. On failure:
   - Logs out user
   - Rejects all queued requests
```

## Integration with Auth Store

The API client integrates seamlessly with Zustand auth store:
- Reads tokens from `useAuthStore.getState().tokens`
- Updates tokens via `setTokens()`
- Triggers logout via `logout()`
- No prop drilling or context required

## Test Results

```
✓ src/services/authService.test.ts (12 tests)
✓ src/services/api.test.ts (10 tests)
✓ src/services/errorHandler.test.ts (24 tests)

Total: 46 tests passed
```

## Files Created

1. `frontend/src/services/api.ts` - Main Axios instance
2. `frontend/src/services/types.ts` - TypeScript types
3. `frontend/src/services/errorHandler.ts` - Error utilities
4. `frontend/src/services/authService.ts` - Auth endpoints
5. `frontend/src/services/searchService.ts` - Search endpoints
6. `frontend/src/services/bookingService.ts` - Booking endpoints
7. `frontend/src/services/recommendationService.ts` - Recommendation endpoints
8. `frontend/src/services/notificationService.ts` - Notification endpoints
9. `frontend/src/services/index.ts` - Service exports
10. `frontend/src/services/api.test.ts` - API client tests
11. `frontend/src/services/errorHandler.test.ts` - Error handler tests
12. `frontend/src/services/authService.test.ts` - Auth service tests
13. `frontend/src/services/README.md` - Documentation
14. `frontend/AXIOS_SETUP.md` - This summary

## Usage Example

```typescript
import { authService, getErrorMessage } from '@/services';
import { useAuthStore } from '@/store/authStore';

function LoginComponent() {
  const { login } = useAuthStore();

  const handleLogin = async (email: string, password: string) => {
    try {
      const { user, tokens } = await authService.login({ email, password });
      login(user, tokens);
      // Subsequent API calls will automatically include the JWT token
    } catch (error) {
      const message = getErrorMessage(error);
      console.error('Login failed:', message);
    }
  };

  return (
    // Component JSX
  );
}
```

## Next Steps

The API client is now ready for use in:
- Task 8.6: Configure AWS Amplify for authentication
- Task 9.x: Authentication UI components
- Task 10.x: Search and landing page components
- Task 11.x: Booking flow components
- Task 12.x: User dashboard components

## Notes

- Axios is already installed as a dependency (v1.6.0)
- All tests pass successfully
- Error handling covers common scenarios
- Token refresh prevents race conditions with request queuing
- Services are type-safe with comprehensive TypeScript types
- Documentation provides clear usage examples
