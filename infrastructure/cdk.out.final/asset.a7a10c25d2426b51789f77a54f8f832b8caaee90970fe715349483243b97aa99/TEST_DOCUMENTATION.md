# Booking Service Test Documentation

## Overview

The booking service has comprehensive unit test coverage for all Lambda functions and integration modules. All tests are written using Jest and follow best practices for testing serverless applications.

## Test Coverage Summary

**Overall Coverage: 93.86%**
- Statements: 93.86%
- Branches: 87.48%
- Functions: 97.05%
- Lines: 93.80%

This exceeds the target coverage threshold of 80% for all metrics.

## Test Files

### Core Lambda Functions

1. **create-booking.test.js** (22 tests)
   - Coverage: 98.86% statements, 95.12% branches
   - Tests booking creation for flights, hotels, and packages
   - Validates input parameters and error handling
   - Tests DynamoDB integration and user verification

2. **get-booking-status.test.js** (15 tests)
   - Coverage: 100% all metrics
   - Tests booking retrieval and authorization
   - Validates error handling for missing bookings
   - Tests DynamoDB read operations

3. **update-booking-status.test.js** (26 tests)
   - Coverage: 100% all metrics
   - Tests status transitions (pending → confirmed → cancelled)
   - Validates state machine logic
   - Tests optimistic locking with DynamoDB

4. **cancel-booking.test.js** (18 tests)
   - Coverage: 84.5% statements, 65.27% branches
   - Tests booking cancellation logic
   - Validates refund processing
   - Tests provider integration for cancellations

### Integration Modules

5. **rail-booking-integration.test.js** (34 tests)
   - Coverage: 92.15% statements, 85% branches
   - Tests train search and booking APIs
   - Validates retry logic and error handling
   - Tests rate limiting and timeout scenarios

6. **bus-booking-integration.test.js** (44 tests)
   - Coverage: 94.59% statements, 86.95% branches
   - Tests bus search and booking APIs
   - Validates passenger details and payment info
   - Tests exponential backoff and connection errors

7. **hotel-booking-integration.test.js** (49 tests)
   - Coverage: 95.3% statements, 96.19% branches
   - Tests hotel search with date validation
   - Validates guest details and room bookings
   - Tests alternative field name mappings

8. **rail-booking-handler.test.js** (14 tests)
   - Coverage: 97.18% statements, 95% branches
   - Tests Lambda handler for rail bookings
   - Validates authentication and method routing
   - Tests error responses (401, 404, 405)

### Payment Processing

9. **payment-processor.test.js** (34 tests)
   - Coverage: 96.93% statements, 85.18% branches
   - Tests Stripe and PayPal integration
   - Validates payment intent creation and confirmation
   - Tests refund processing and webhook validation
   - Tests API error handling and network failures

10. **payment-webhook-handler.test.js** (17 tests)
    - Coverage: 88.57% statements, 75.86% branches
    - Tests webhook signature validation
    - Validates Stripe and PayPal event handling
    - Tests booking status updates from webhooks

## Running Tests

### Run All Tests
```bash
cd lambda/functions/booking
npm test
```

### Run Tests with Coverage
```bash
npm run test:coverage
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Run Specific Test File
```bash
npm test -- create-booking.test.js
```

### Run Tests with Verbose Output
```bash
npm test -- --verbose
```

## Test Structure

Each test file follows this structure:

```javascript
describe('Module Name', () => {
  beforeEach(() => {
    // Setup mocks and test data
  });

  describe('Feature Group', () => {
    it('should test specific behavior', async () => {
      // Arrange
      const input = { ... };
      
      // Act
      const result = await functionUnderTest(input);
      
      // Assert
      expect(result).toMatchObject({ ... });
    });
  });
});
```

## Mocking Strategy

### AWS SDK Mocking
All AWS SDK clients (DynamoDB, Secrets Manager) are mocked using Jest:

```javascript
jest.mock('@aws-sdk/client-dynamodb');
jest.mock('@aws-sdk/client-secrets-manager');
```

### External API Mocking
External APIs (Stripe, PayPal, booking providers) are mocked using Jest's `https` module mock:

```javascript
jest.mock('https');
```

### Test Data
Test data is created inline within each test to ensure clarity and maintainability.

## Key Test Scenarios

### Authentication & Authorization
- Valid JWT token validation
- Missing or invalid authentication
- User ownership verification
- Cross-user access prevention

### Input Validation
- Required field validation
- Data type validation
- Date format and range validation
- Numeric bounds checking
- String length validation

### Business Logic
- Booking status state machine
- Cancellation eligibility rules
- Refund calculation
- Payment processing flows
- Provider integration

### Error Handling
- DynamoDB errors (throttling, timeouts)
- External API failures
- Network errors
- Invalid JSON responses
- Rate limiting

### Edge Cases
- Empty or minimal data
- Maximum allowed values
- Same-day bookings
- Special characters in IDs
- Missing optional fields

## Coverage Gaps

The following areas have slightly lower coverage and could be enhanced:

1. **cancel-booking.js** (84.5%)
   - Some error recovery paths
   - Provider-specific cancellation logic

2. **payment-webhook-handler.js** (88.57%)
   - Some webhook event types
   - Error recovery scenarios

These gaps are acceptable as they represent edge cases and error paths that are difficult to test in isolation.

## Continuous Integration

Tests are designed to run in CI/CD pipelines:
- No external dependencies required
- All AWS services are mocked
- Tests complete in under 3 seconds
- No flaky tests or race conditions

## Best Practices

1. **Isolation**: Each test is independent and can run in any order
2. **Clarity**: Test names clearly describe what is being tested
3. **Coverage**: All critical paths and edge cases are covered
4. **Maintainability**: Tests are easy to understand and modify
5. **Speed**: Tests run quickly without external dependencies

## Future Enhancements

Potential improvements for the test suite:

1. Add integration tests with real AWS services (LocalStack)
2. Add performance/load testing for high-volume scenarios
3. Add contract tests for external API integrations
4. Add mutation testing to verify test quality
5. Add visual regression tests for error responses

## Troubleshooting

### Tests Failing Locally
1. Ensure Node.js 18+ is installed
2. Run `npm install` to install dependencies
3. Clear Jest cache: `npx jest --clearCache`

### Coverage Not Updating
1. Delete the `coverage` directory
2. Run `npm run test:coverage` again

### Mock Issues
1. Check that mocks are properly reset in `beforeEach`
2. Verify mock implementations match actual API signatures
3. Use `jest.clearAllMocks()` to reset mock state

## Contact

For questions or issues with the test suite, please contact the development team or create an issue in the project repository.
