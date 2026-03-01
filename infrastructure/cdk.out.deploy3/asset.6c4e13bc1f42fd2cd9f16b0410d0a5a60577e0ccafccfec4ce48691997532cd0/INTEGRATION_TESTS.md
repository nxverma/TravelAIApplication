# Search Service Integration Tests

## Overview

The integration tests verify end-to-end functionality of the search service endpoints, including:
- Search orchestrator with Kendra integration
- Search suggestions with query completion
- Vector embedding generation with Bedrock
- Cache functionality and performance
- DynamoDB data enrichment
- Error handling and edge cases

## Prerequisites

### AWS Resources Required

The integration tests require the following AWS resources to be deployed:

1. **Amazon Kendra Index**
   - Environment variable: `KENDRA_INDEX_ID`
   - Used for semantic search and query suggestions

2. **DynamoDB Table**
   - Environment variable: `TRAVEL_DATA_TABLE`
   - Table schema: `locationId` (PK), `category` (SK)
   - Used for storing and enriching travel data

3. **Amazon Bedrock Access**
   - Model: `amazon.titan-embed-text-v1`
   - Used for generating vector embeddings
   - Requires Bedrock service access in your AWS account

4. **AWS Credentials**
   - Environment variable: `AWS_REGION` (default: us-east-1)
   - Valid AWS credentials with permissions for:
     - Kendra: `kendra:Query`, `kendra:GetQuerySuggestions`
     - DynamoDB: `dynamodb:PutItem`, `dynamodb:GetItem`, `dynamodb:DeleteItem`, `dynamodb:BatchGetItem`
     - Bedrock: `bedrock:InvokeModel`

## Running Integration Tests

### 1. Set Environment Variables

```bash
export INTEGRATION_TEST=true
export AWS_REGION=us-east-1
export KENDRA_INDEX_ID=your-kendra-index-id
export TRAVEL_DATA_TABLE=your-travel-data-table-name
export CACHE_ENABLED=true
export CACHE_TTL_MS=300000
```

### 2. Install Dependencies

```bash
cd lambda/functions/search
npm install
```

### 3. Run Integration Tests

```bash
# Run all tests (unit + integration)
npm test

# Run only integration tests
npm test -- search.integration.test.js

# Run with verbose output
npm test -- search.integration.test.js --verbose

# Run with coverage
npm test -- search.integration.test.js --coverage
```

### 4. Skip Integration Tests

If you don't have AWS resources deployed, the integration tests will be automatically skipped:

```bash
# Integration tests will be skipped if INTEGRATION_TEST != 'true'
npm test
```

## Test Structure

### Test Suites

1. **Search Orchestrator Integration**
   - Basic search functionality
   - Filter application (category, rating, price, interests)
   - Sorting (relevance, rating, price, date)
   - Pagination
   - Cache behavior
   - Error handling

2. **Search Suggestions Integration**
   - Query suggestions retrieval
   - Highlight extraction
   - Result limits
   - Fallback behavior
   - Error handling

3. **Embedding Generation Integration**
   - Vector embedding generation
   - Consistency verification
   - Text truncation
   - Error handling

4. **Cache Integration**
   - Cache hit/miss behavior
   - Cache key generation
   - Cache statistics
   - Multiple query caching

5. **End-to-End Workflows**
   - Complete search flow (suggestions → embedding → search)
   - Progressive filtering
   - Multi-page pagination

6. **Error Handling and Edge Cases**
   - Malformed parameters
   - Concurrent requests
   - Special characters
   - Long queries
   - Maximum filter values

7. **Performance and Reliability**
   - Response time verification
   - Rapid successive requests
   - Cache performance

## Test Data

The integration tests automatically create and clean up test data:

### Test Locations

```javascript
[
  {
    locationId: 'test-loc-{timestamp}-1',
    category: 'destination',
    name: 'Beautiful Beach Paradise',
    ratings: 4.8,
    metadata: {
      region: 'Caribbean',
      price_range: 'luxury',
      interests: ['beach', 'relaxation', 'water sports'],
      price: 2500,
      duration: 7,
    }
  },
  {
    locationId: 'test-loc-{timestamp}-2',
    category: 'hotel',
    name: 'Mountain Resort & Spa',
    ratings: 4.5,
    metadata: {
      region: 'Europe',
      price_range: 'moderate',
      interests: ['adventure', 'relaxation'],
      price: 1500,
      duration: 5,
    }
  }
]
```

### Cleanup

- Test data is automatically cleaned up after all tests complete
- Cache is cleared before and after test execution
- No manual cleanup required

## Expected Results

### Successful Test Run

```
PASS lambda/functions/search/search.integration.test.js
  Search Service Integration Tests
    Search Orchestrator Integration
      ✓ should successfully execute search with valid query (XXXms)
      ✓ should return cached results on second identical query (XXXms)
      ✓ should apply category filter correctly (XXXms)
      ... (more tests)
    Search Suggestions Integration
      ✓ should successfully retrieve suggestions for valid query (XXXms)
      ... (more tests)
    Embedding Generation Integration
      ✓ should successfully generate embedding for text (XXXms)
      ... (more tests)
    Cache Integration
      ✓ should cache search results correctly (XXXms)
      ... (more tests)
    End-to-End Search Workflows
      ✓ should complete full search workflow (XXXms)
      ... (more tests)
    Error Handling and Edge Cases
      ✓ should handle malformed query parameters gracefully (XXXms)
      ... (more tests)
    Performance and Reliability
      ✓ should complete search within acceptable time (XXXms)
      ... (more tests)

Test Suites: 1 passed, 1 total
Tests:       XX passed, XX total
```

## Troubleshooting

### Common Issues

1. **Tests are skipped**
   - Ensure `INTEGRATION_TEST=true` is set
   - Check that environment variable is exported

2. **Kendra errors**
   - Verify `KENDRA_INDEX_ID` is correct
   - Ensure Kendra index is active and has data
   - Check IAM permissions for Kendra access

3. **DynamoDB errors**
   - Verify `TRAVEL_DATA_TABLE` exists
   - Check table schema matches expected format
   - Ensure IAM permissions for DynamoDB operations

4. **Bedrock errors**
   - Verify Bedrock service is available in your region
   - Check model access is enabled in Bedrock console
   - Ensure IAM permissions for Bedrock InvokeModel

5. **Timeout errors**
   - Increase Jest timeout: `jest.setTimeout(30000)`
   - Check AWS service availability
   - Verify network connectivity

### Debug Mode

Enable detailed logging:

```bash
export DEBUG=true
npm test -- search.integration.test.js --verbose
```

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
  integration-test:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: |
          cd lambda/functions/search
          npm install
      
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      
      - name: Run integration tests
        env:
          INTEGRATION_TEST: true
          KENDRA_INDEX_ID: ${{ secrets.KENDRA_INDEX_ID }}
          TRAVEL_DATA_TABLE: ${{ secrets.TRAVEL_DATA_TABLE }}
        run: |
          cd lambda/functions/search
          npm test -- search.integration.test.js
```

## Performance Benchmarks

Expected performance metrics:

- **Search query**: < 2 seconds (first request)
- **Cached search**: < 100ms (subsequent requests)
- **Suggestions**: < 500ms
- **Embedding generation**: < 1 second
- **Concurrent requests**: All succeed without throttling

## Coverage Goals

- **Line coverage**: > 80%
- **Branch coverage**: > 75%
- **Function coverage**: > 85%

## Best Practices

1. **Run integration tests before deployment**
   - Verify all AWS resources are working
   - Catch integration issues early

2. **Monitor test execution time**
   - Track performance degradation
   - Optimize slow tests

3. **Keep test data minimal**
   - Use only necessary test data
   - Clean up after tests

4. **Use separate test environment**
   - Don't run against production resources
   - Use dedicated test AWS account/resources

5. **Handle flaky tests**
   - Add retries for network-dependent tests
   - Use appropriate timeouts
   - Log detailed error information

## Related Documentation

- [Search Service Implementation](./IMPLEMENTATION_SUMMARY.md)
- [Caching Strategy](./CACHING.md)
- [Search Service Guide](../../infrastructure/docs/search-service-guide.md)
- [Auth Integration Tests](../auth/INTEGRATION_TESTS.md)
