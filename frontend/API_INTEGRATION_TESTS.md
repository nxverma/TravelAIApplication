# API Integration Tests - Task 14.6

## Overview

Comprehensive integration tests for the API client layer, covering authentication, error handling, retry logic, interceptors, and endpoint integration.

## Test Coverage

### 1. Authentication Integration (4 tests)
- ✅ Successfully authenticate and make API call
- ✅ Handle token refresh flow on 401 error
- ✅ Logout user when token refresh fails
- ✅ Queue multiple requests during token refresh

**Key Features Tested:**
- JWT token injection in Authorization header
- Automatic token refresh on 401 errors
- Request queuing during token refresh
- User logout on refresh failure

### 2. Error Handling and Retry Logic (6 tests)
- ✅ Retry on network errors with exponential backoff
- ✅ Retry on 503 Service Unavailable
- ✅ Do not retry on 400 Bad Request
- ✅ Do not retry on 404 Not Found
- ✅ Stop retrying after max retries exceeded
- ✅ Handle timeout errors

**Key Features Tested:**
- Exponential backoff with jitter
- Retry on network errors (ERR_NETWORK, ECONNABORTED)
- Retry on 5xx server errors
- No retry on 4xx client errors (except 401)
- Max retry limit enforcement (3 retries)

### 3. Request/Response Interceptor Integration (5 tests)
- ✅ Add all required headers to requests
- ✅ Preserve custom correlation ID
- ✅ Track request duration and performance
- ✅ Handle response cache headers
- ✅ Propagate correlation ID through retries

**Key Features Tested:**
- Authorization header injection
- Request ID generation (req_*)
- Correlation ID generation (corr_*)
- Cache-Control headers
- Performance metrics tracking
- Header propagation through retries

### 4. API Endpoint Integration (9 tests)

#### Search Endpoints (2 tests)
- ✅ Successfully search destinations
- ✅ Get search suggestions

#### Booking Endpoints (3 tests)
- ✅ Create a booking
- ✅ Get booking status
- ✅ Cancel a booking

#### Recommendation Endpoints (2 tests)
- ✅ Get personalized recommendations
- ✅ Generate AI recommendations

#### Notification Endpoints (2 tests)
- ✅ Get notification preferences
- ✅ Update notification preferences

**Key Features Tested:**
- GET, POST, PUT, DELETE operations
- Query parameters
- Request/response data structures
- Status code handling

### 5. Loading State Integration (3 tests)
- ✅ Integrate with loading state management
- ✅ Clear loading state on error
- ✅ Do not show loading for GET requests by default

**Key Features Tested:**
- Loading state start/stop
- Integration with UI store
- Automatic cleanup on error
- Selective loading for different HTTP methods

### 6. Request Cancellation (2 tests)
- ✅ Cancel ongoing request
- ✅ Track active request count

**Key Features Tested:**
- Cancel token creation
- Request cancellation
- Active request tracking
- Cleanup after cancellation

### 7. Network Error Scenarios (4 tests)
- ✅ Handle complete network failure
- ✅ Handle DNS resolution failure
- ✅ Handle connection refused
- ✅ Handle intermittent network issues

**Key Features Tested:**
- ERR_NETWORK handling
- ENOTFOUND (DNS) handling
- ECONNREFUSED handling
- Recovery from intermittent failures

### 8. Complex Integration Scenarios (4 tests)
- ✅ Handle search, booking, and notification flow
- ✅ Handle concurrent requests with different outcomes
- ✅ Maintain performance under load
- ✅ Handle mixed success and retry scenarios

**Key Features Tested:**
- Multi-step workflows
- Concurrent request handling
- Performance under load (10 concurrent requests)
- Mixed success/failure scenarios

### 9. Error Boundary Integration (1 test)
- ✅ Provide detailed error information for error boundaries

**Key Features Tested:**
- Error response structure
- Error details propagation
- Error code and message extraction

## Test Statistics

- **Total Tests:** 38
- **Passed:** 38
- **Failed:** 0
- **Duration:** ~16-18 seconds

## Key Integration Points Tested

1. **Authentication Service Integration**
   - Token retrieval via `getAccessToken()`
   - Token refresh via `refreshAuthTokens()`
   - User logout via `signOutUser()`

2. **UI Store Integration**
   - Loading state management
   - Global loading indicator
   - Loading state cleanup

3. **Error Handler Integration**
   - Error categorization
   - Error message extraction
   - Retry logic coordination

4. **API Endpoints**
   - Search service endpoints
   - Booking service endpoints
   - Recommendation service endpoints
   - Notification service endpoints

## Test Utilities Used

- **Vitest:** Test framework
- **Axios Mock Adapter:** Custom mock adapter for request simulation
- **Zustand:** State management testing
- **Vi Mocks:** Function mocking for dependencies

## Running the Tests

```bash
# Run all API integration tests
npm test -- src/services/api.integration.test.ts

# Run with watch mode
npm test -- src/services/api.integration.test.ts --watch

# Run with coverage
npm test -- src/services/api.integration.test.ts --coverage
```

## Test Patterns

### 1. Mock Adapter Pattern
```typescript
const mockAdapter = vi.fn().mockResolvedValue({
  data: { success: true },
  status: 200,
  headers: {},
  config: {},
});
apiClient.defaults.adapter = mockAdapter;
```

### 2. Error Simulation Pattern
```typescript
const mockAdapter = vi.fn().mockRejectedValue({
  response: { status: 500 },
  config: { headers: {} },
});
```

### 3. Retry Testing Pattern
```typescript
let callCount = 0;
const mockAdapter = vi.fn().mockImplementation((config) => {
  callCount++;
  if (callCount < 3) {
    return Promise.reject(error);
  }
  return Promise.resolve(response);
});
```

### 4. Concurrent Request Pattern
```typescript
const results = await Promise.allSettled([
  apiClient.get('/resource1'),
  apiClient.get('/resource2'),
  apiClient.get('/resource3'),
]);
```

## Coverage Areas

✅ Authentication flow
✅ Token refresh mechanism
✅ Request interceptors
✅ Response interceptors
✅ Error handling
✅ Retry logic with exponential backoff
✅ Loading state management
✅ Request cancellation
✅ Performance tracking
✅ Network error scenarios
✅ API endpoint integration
✅ Concurrent request handling
✅ Error boundary integration

## Notes

- Tests use mocked Axios adapters to avoid real network calls
- All tests are isolated and can run independently
- Performance metrics are cleared between tests
- Loading states are reset before each test
- Tests verify both success and failure scenarios
- Retry logic includes timing verification for exponential backoff

## Future Enhancements

- Add tests for request/response transformation
- Add tests for custom error recovery strategies
- Add tests for rate limiting scenarios
- Add tests for circuit breaker patterns
- Add performance benchmarking tests
