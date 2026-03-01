# Recommendation Engine Integration Tests

## Overview

This document describes the integration tests for the Recommendation Engine Lambda function with Amazon Bedrock. These tests verify the complete recommendation workflow including Bedrock API integration, DynamoDB operations, caching, and end-to-end recommendation generation.

## Test Coverage

### 1. Basic Recommendation Generation
- **GET request recommendations**: Verifies basic recommendation generation with default parameters
- **POST request recommendations**: Tests custom parameters including preferences and context
- **Recommendation structure validation**: Ensures all required fields are present and properly formatted

### 2. Bedrock API Integration
- **Bedrock invocation**: Verifies successful API calls to Amazon Bedrock
- **Response parsing**: Tests parsing of Claude's JSON responses
- **Category-specific recommendations**: Validates different recommendation types (destination, hotel, activity)
- **Limit parameter handling**: Ensures recommendation count respects requested limits

### 3. Prompt Generation and Context
- **User preferences inclusion**: Verifies user preferences are incorporated into prompts
- **Travel history integration**: Tests that past bookings influence recommendations
- **Additional context handling**: Validates custom context in POST requests
- **Preference merging**: Tests override behavior of custom preferences

### 4. Caching Functionality
- **Cache on first request**: Verifies recommendations are cached after generation
- **Cache hit on subsequent requests**: Tests cache retrieval for identical requests
- **Cache bypass with refresh**: Validates refresh parameter bypasses cache
- **Separate cache entries**: Ensures different parameters create distinct cache entries
- **POST request cache bypass**: Confirms POST requests always generate fresh recommendations
- **Cache statistics**: Validates cache hit/miss tracking

### 5. Error Handling
- **Unauthenticated requests**: Tests 401 response for missing authentication
- **Non-existent user**: Validates 404 response for invalid user IDs
- **Invalid JSON body**: Tests error handling for malformed POST requests
- **Maximum limit enforcement**: Verifies limit is capped at MAX_LIMIT (20)
- **Missing travel history**: Ensures graceful handling when user has no bookings

### 6. Personalization Integration
- **User profile personalization**: Verifies recommendations are tailored to user preferences
- **Different user preferences**: Tests that different users get different recommendations
- **Match reason generation**: Validates personalized match reasons are provided

### 7. End-to-End Workflows
- **Complete recommendation workflow**: Tests full flow from request to cached response
- **Concurrent requests**: Validates handling of multiple simultaneous requests
- **Refresh workflow**: Tests cache refresh behavior
- **Category filtering**: Verifies category-specific recommendation generation

### 8. Performance and Reliability
- **Response time**: Ensures recommendations are generated within acceptable time (<10s)
- **Rapid successive requests**: Tests efficient handling of multiple quick requests
- **Cache statistics**: Validates cache performance metrics

### 9. Bedrock Model Configuration
- **Model usage**: Verifies configured Bedrock model is used correctly
- **Category handling**: Tests different recommendation categories with Bedrock

## Running Integration Tests

### Prerequisites

1. **AWS Resources Deployed**:
   - DynamoDB tables (Users, Bookings)
   - Amazon Bedrock access configured
   - Proper IAM permissions

2. **Environment Variables**:
   ```bash
   export INTEGRATION_TEST=true
   export AWS_REGION=us-east-1
   export BEDROCK_REGION=us-east-1
   export USERS_TABLE=your-users-table-name
   export BOOKINGS_TABLE=your-bookings-table-name
   export BEDROCK_RECOMMENDATION_MODEL=anthropic.claude-3-sonnet-20240229-v1:0
   ```

3. **AWS Credentials**:
   - Ensure AWS credentials are configured with appropriate permissions
   - Credentials should have access to DynamoDB and Bedrock

### Running Tests

```bash
# Run all integration tests
INTEGRATION_TEST=true npm test recommendation-engine.integration.test.js

# Run with verbose output
INTEGRATION_TEST=true npm test recommendation-engine.integration.test.js -- --verbose

# Run specific test suite
INTEGRATION_TEST=true npm test recommendation-engine.integration.test.js -- -t "Basic Recommendation Generation"
```

### Skipping Integration Tests

By default, integration tests are skipped unless `INTEGRATION_TEST=true` is set. This prevents accidental execution during regular unit test runs.

```bash
# This will skip integration tests
npm test

# This will run integration tests
INTEGRATION_TEST=true npm test
```

## Test Data

### Test User Profile
```javascript
{
  userId: "test-user-{timestamp}",
  name: "Integration Test User",
  email: "integration-test@example.com",
  preferences: {
    budget: "moderate",
    travelStyle: "adventure",
    interests: ["hiking", "culture", "food"]
  }
}
```

### Test Bookings
```javascript
[
  {
    bookingId: "test-booking-{timestamp}-1",
    type: "package",
    status: "confirmed",
    details: {
      destination: "Paris, France",
      startDate: "2024-01-15",
      endDate: "2024-01-22",
      travelers: 2,
      totalCost: 3500
    }
  },
  {
    bookingId: "test-booking-{timestamp}-2",
    type: "hotel",
    status: "confirmed",
    details: {
      destination: "Tokyo, Japan",
      startDate: "2024-03-10",
      endDate: "2024-03-17",
      travelers: 1,
      totalCost: 2800
    }
  }
]
```

## Test Cleanup

The test suite automatically:
- Creates test data before all tests (`beforeAll`)
- Cleans up test data after all tests (`afterAll`)
- Clears recommendation cache before and after tests

Test data uses unique timestamps to avoid conflicts with existing data.

## Expected Results

### Successful Test Run
```
Recommendation Engine Integration Tests with Bedrock
  ✓ Basic Recommendation Generation (9 tests)
  ✓ Bedrock API Integration (5 tests)
  ✓ Prompt Generation and Context (4 tests)
  ✓ Caching Functionality (5 tests)
  ✓ Error Handling (6 tests)
  ✓ Personalization Integration (2 tests)
  ✓ End-to-End Workflows (3 tests)
  ✓ Performance and Reliability (3 tests)
  ✓ Bedrock Model Configuration (2 tests)

Total: 39 tests passed
```

## Troubleshooting

### Common Issues

1. **Tests Skipped**:
   - Ensure `INTEGRATION_TEST=true` is set
   - Check that environment variable is exported

2. **DynamoDB Errors**:
   - Verify table names are correct
   - Check IAM permissions for DynamoDB access
   - Ensure tables exist in the specified region

3. **Bedrock Errors**:
   - Verify Bedrock access is enabled in your AWS account
   - Check model ID is correct and available in your region
   - Ensure IAM permissions include Bedrock access
   - Verify region supports the specified model

4. **Timeout Errors**:
   - Bedrock API calls can take 5-10 seconds
   - Increase Jest timeout if needed: `jest.setTimeout(30000)`
   - Check network connectivity to AWS services

5. **Authentication Errors**:
   - Verify AWS credentials are configured
   - Check IAM role/user has necessary permissions
   - Ensure credentials are not expired

### Debug Mode

Enable debug logging:
```bash
export DEBUG=true
INTEGRATION_TEST=true npm test recommendation-engine.integration.test.js
```

## Performance Benchmarks

Expected performance metrics:
- **First recommendation request**: 3-8 seconds (includes Bedrock API call)
- **Cached recommendation request**: <100ms
- **Concurrent requests**: All complete within 10 seconds
- **Cache hit rate**: >80% for repeated requests

## Best Practices

1. **Run integration tests in CI/CD**:
   - Include in staging deployment pipeline
   - Run before production deployments
   - Use dedicated test AWS account

2. **Monitor test execution time**:
   - Track Bedrock API latency
   - Monitor DynamoDB response times
   - Alert on performance degradation

3. **Test data isolation**:
   - Use unique identifiers (timestamps)
   - Clean up test data after execution
   - Avoid conflicts with production data

4. **Cost considerations**:
   - Bedrock API calls incur costs
   - Limit integration test frequency
   - Use smaller limits in tests (3-5 recommendations)

## Related Documentation

- [Recommendation Engine README](./README.md)
- [Bedrock Setup Guide](../../infrastructure/docs/bedrock-setup.md)
- [Caching Documentation](./CACHING.md)
- [Personalization Documentation](./PERSONALIZATION.md)
- [Prompt Templates Documentation](./PROMPT_TEMPLATES.md)

## Maintenance

### Updating Tests

When modifying the recommendation engine:
1. Update relevant integration tests
2. Add new tests for new features
3. Verify all tests pass before merging
4. Update this documentation

### Test Data Updates

If test data structure changes:
1. Update `testUserProfile` and `testBookings` in test file
2. Verify cleanup functions handle new fields
3. Update documentation examples

## Support

For issues or questions:
- Check CloudWatch logs for Lambda execution details
- Review Bedrock API documentation
- Consult AWS support for service-specific issues
