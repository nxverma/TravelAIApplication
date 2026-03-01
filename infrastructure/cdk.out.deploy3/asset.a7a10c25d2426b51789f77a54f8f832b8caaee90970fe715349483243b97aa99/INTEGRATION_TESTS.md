# Booking Service Integration Tests

## Overview

The booking service integration tests verify end-to-end functionality of all booking endpoints including:

- **Create Booking** (POST /bookings)
- **Get Booking Status** (GET /bookings/{id})
- **Update Booking Status** (PUT /bookings/{id})
- **Cancel Booking** (DELETE /bookings/{id})

These tests interact with actual AWS resources (DynamoDB, Secrets Manager) and validate the complete booking workflow.

## Prerequisites

### 1. AWS Resources

The following AWS resources must be deployed:

- **DynamoDB Tables**:
  - `BOOKINGS_TABLE` - Stores booking records
  - `USERS_TABLE` - Stores user profiles

- **Secrets Manager** (optional):
  - `travel-ai/booking-api-keys` - Contains external API keys

### 2. Environment Variables

Set the following environment variables before running tests:

```bash
export INTEGRATION_TEST=true
export AWS_REGION=us-east-1
export BOOKINGS_TABLE=travel-ai-bookings-dev
export USERS_TABLE=travel-ai-users-dev
export BOOKING_API_SECRETS_NAME=travel-ai/booking-api-keys
```

### 3. AWS Credentials

Ensure AWS credentials are configured with permissions to:
- Read/Write to DynamoDB tables
- Read from Secrets Manager
- CloudWatch Logs (for Lambda execution logs)

## Running Integration Tests

### Run All Integration Tests

```bash
cd lambda/functions/booking
npm test -- booking.integration.test.js
```

### Run Specific Test Suite

```bash
# Run only create booking tests
npm test -- booking.integration.test.js -t "Create Booking Flow"

# Run only end-to-end workflow tests
npm test -- booking.integration.test.js -t "End-to-End Booking Workflows"

# Run only authentication tests
npm test -- booking.integration.test.js -t "Authentication and Authorization"
```

### Run with Coverage

```bash
npm test -- booking.integration.test.js --coverage
```

### Run in Watch Mode

```bash
npm test -- booking.integration.test.js --watch
```

## Test Structure

### Test Suites

1. **Create Booking Flow**
   - Valid booking creation (flight, hotel, package)
   - Input validation (invalid type, dates, travelers)
   - Authorization checks
   - DynamoDB persistence verification

2. **Get Booking Status Flow**
   - Successful retrieval
   - Non-existent booking handling
   - Cross-user access prevention
   - Missing parameter validation

3. **Update Booking Status Flow**
   - Valid status transitions (pending → confirmed, pending → cancelled)
   - Invalid transition rejection
   - Idempotent updates
   - Optimistic locking
   - Status history tracking

4. **Cancel Booking Flow**
   - Cancellation from pending and confirmed states
   - Already cancelled rejection
   - Refund processing
   - Provider integration (mocked)

5. **End-to-End Booking Workflows**
   - Complete lifecycle: create → confirm → cancel
   - Direct cancellation: create → cancel
   - Multiple bookings per user
   - Concurrent operations

6. **Error Handling and Edge Cases**
   - Malformed JSON
   - Missing request body
   - Concurrent operations
   - Maximum duration/travelers
   - Optimistic locking conflicts

7. **DynamoDB Integration**
   - Field persistence
   - Status history maintenance
   - Cancellation info storage

8. **Authentication and Authorization**
   - JWT enforcement on all endpoints
   - Cross-user access prevention
   - Unauthorized request rejection

9. **Performance and Reliability**
   - Response time validation (< 3 seconds)
   - Rapid successive operations
   - Batch booking creation

## Test Data Management

### Setup

- Creates a test user in `USERS_TABLE` before all tests
- Test user ID: `test-user-{timestamp}`

### Cleanup

- Automatically deletes all test bookings after tests complete
- Removes test user from `USERS_TABLE`
- Cleanup runs even if tests fail

### Test Isolation

- Each test creates its own booking data
- Booking IDs are tracked in `testBookings` array
- No shared state between test suites

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Integration Tests

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  integration-tests:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: |
          cd lambda/functions/booking
          npm ci
      
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      
      - name: Run integration tests
        env:
          INTEGRATION_TEST: true
          AWS_REGION: us-east-1
          BOOKINGS_TABLE: travel-ai-bookings-dev
          USERS_TABLE: travel-ai-users-dev
        run: |
          cd lambda/functions/booking
          npm test -- booking.integration.test.js
```

## Troubleshooting

### Tests are Skipped

**Problem**: All tests show as skipped

**Solution**: Ensure `INTEGRATION_TEST=true` is set:
```bash
export INTEGRATION_TEST=true
npm test -- booking.integration.test.js
```

### DynamoDB Access Errors

**Problem**: `ResourceNotFoundException` or access denied errors

**Solutions**:
1. Verify table names are correct
2. Check AWS credentials have DynamoDB permissions
3. Ensure tables exist in the specified region

### Cleanup Failures

**Problem**: Test data not cleaned up after tests

**Solutions**:
1. Manually delete test bookings from DynamoDB console
2. Check CloudWatch logs for cleanup errors
3. Verify delete permissions on DynamoDB tables

### Timeout Errors

**Problem**: Tests timeout or take too long

**Solutions**:
1. Increase Jest timeout: `jest.setTimeout(30000)`
2. Check AWS service health
3. Verify network connectivity to AWS

### Concurrent Update Conflicts

**Problem**: Tests fail with `ConditionalCheckFailedException`

**Solution**: This is expected behavior for concurrent updates. Tests handle 409 status codes appropriately.

## Best Practices

1. **Run Locally First**: Test integration tests locally before pushing to CI/CD
2. **Use Dev Environment**: Never run integration tests against production resources
3. **Monitor Costs**: Integration tests create real AWS resources - monitor usage
4. **Cleanup Verification**: Check DynamoDB tables after test runs to ensure cleanup
5. **Parallel Execution**: Avoid running multiple integration test suites in parallel to prevent conflicts

## Performance Benchmarks

Expected performance metrics:

- **Booking Creation**: < 1 second
- **Status Retrieval**: < 500ms
- **Status Update**: < 1 second
- **Cancellation**: < 2 seconds (includes provider integration)
- **Full Workflow**: < 5 seconds

## Related Documentation

- [Unit Tests Documentation](./TEST_DOCUMENTATION.md)
- [Booking Service README](./README.md)
- [API Documentation](../../docs/api-reference.md)
