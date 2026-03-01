# Authentication Integration Tests

This directory contains integration tests for the authentication service that verify the complete authentication flow including AWS Cognito and DynamoDB integration.

## Overview

The integration tests (`auth.integration.test.js`) test the following flows:

1. **User Registration Flow**
   - Successful registration with Cognito and DynamoDB
   - Duplicate user rejection
   - Input validation (email, password)
   - Concurrent registration handling

2. **User Login Flow**
   - Successful authentication with valid credentials
   - Invalid credentials rejection
   - Non-existent user handling
   - Email verification status

3. **Token Refresh Flow**
   - Valid refresh token handling
   - Invalid token rejection
   - Missing token validation

4. **Password Reset Flow**
   - Initiate reset (send verification code)
   - Confirm reset with code
   - Invalid code handling
   - Password strength validation

5. **End-to-End Flow**
   - Complete registration → login → refresh → password reset flow

6. **Error Handling**
   - Malformed JSON
   - Missing request body
   - Concurrent operations

## Prerequisites

Before running integration tests, you need:

1. **AWS Infrastructure Deployed**
   - Cognito User Pool
   - DynamoDB Users table
   - Proper IAM permissions

2. **Environment Variables**
   ```bash
   export AWS_REGION=us-east-1
   export USER_POOL_ID=us-east-1_XXXXXXXXX
   export USER_POOL_CLIENT_ID=XXXXXXXXXXXXXXXXXXXXXXXXXX
   export USERS_TABLE=TravelAI-Users-Dev
   export INTEGRATION_TEST=true
   ```

3. **AWS Credentials**
   - Configured via AWS CLI (`aws configure`)
   - Or via environment variables (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
   - Or via IAM role (if running on EC2/Lambda)

4. **Cognito User Pool Configuration**
   - USER_PASSWORD_AUTH flow must be enabled
   - Email verification should be optional for testing (or use AdminConfirmSignUpCommand)
   - Password policy should match the validation rules in the code

## Running Integration Tests

### Run All Tests (Unit + Integration)
```bash
npm run test:all
```

### Run Only Integration Tests
```bash
npm run test:integration
```

### Run Only Unit Tests
```bash
npm run test:unit
```

### Run Specific Integration Test
```bash
INTEGRATION_TEST=true jest --testPathPattern=integration --testNamePattern="User Registration Flow"
```

## Test Configuration

Integration tests are **skipped by default** unless `INTEGRATION_TEST=true` is set. This prevents accidental execution during regular unit test runs.

### Jest Configuration

The integration tests use the same Jest configuration as unit tests but:
- Do NOT mock AWS SDK clients
- Make real API calls to AWS services
- Require actual AWS resources
- Include cleanup logic to remove test data

### Test Data Cleanup

The integration tests automatically clean up test data:
- Deletes test users from Cognito after tests complete
- Removes test user profiles from DynamoDB
- Uses unique email addresses (timestamp-based) to avoid conflicts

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
          cd lambda/functions/auth
          npm install
      
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      
      - name: Run integration tests
        run: |
          cd lambda/functions/auth
          npm run test:integration
        env:
          USER_POOL_ID: ${{ secrets.USER_POOL_ID }}
          USER_POOL_CLIENT_ID: ${{ secrets.USER_POOL_CLIENT_ID }}
          USERS_TABLE: ${{ secrets.USERS_TABLE }}
          INTEGRATION_TEST: true
```

## Troubleshooting

### Tests are Skipped

**Problem**: Integration tests show as "skipped" in the output.

**Solution**: Ensure `INTEGRATION_TEST=true` is set:
```bash
INTEGRATION_TEST=true npm run test:integration
```

### AWS Credentials Error

**Problem**: `Unable to locate credentials`

**Solution**: Configure AWS credentials:
```bash
aws configure
# Or export credentials
export AWS_ACCESS_KEY_ID=your_key
export AWS_SECRET_ACCESS_KEY=your_secret
```

### User Pool Not Found

**Problem**: `ResourceNotFoundException: User pool not found`

**Solution**: Verify environment variables:
```bash
echo $USER_POOL_ID
echo $USER_POOL_CLIENT_ID
```

Deploy infrastructure if not already deployed:
```bash
cd infrastructure
npm run deploy
```

### Email Not Verified Error

**Problem**: Login fails with `EMAIL_NOT_VERIFIED` error

**Solution**: This is expected behavior. The integration tests handle this case. To test successful login:

1. Use AdminConfirmSignUpCommand in the test
2. Or configure Cognito to auto-verify emails
3. Or use a pre-confirmed test user

### Cleanup Failures

**Problem**: Test data not cleaned up after test failure

**Solution**: Manually clean up:
```bash
# Delete Cognito user
aws cognito-idp admin-delete-user \
  --user-pool-id $USER_POOL_ID \
  --username test-user@example.com

# Delete DynamoDB item
aws dynamodb delete-item \
  --table-name $USERS_TABLE \
  --key '{"userId": {"S": "user-id-here"}}'
```

### Rate Limiting

**Problem**: `TooManyRequestsException` during tests

**Solution**: 
- Add delays between test runs
- Use separate test user pool for integration tests
- Implement exponential backoff in tests

## Best Practices

1. **Use Unique Test Data**: Tests use timestamp-based email addresses to avoid conflicts
2. **Clean Up Resources**: Always clean up test data in `afterAll` hooks
3. **Handle Async Operations**: Use proper async/await patterns
4. **Test Isolation**: Each test should be independent and not rely on other tests
5. **Environment Separation**: Use separate AWS resources for testing (dev/test environment)
6. **Secure Credentials**: Never commit AWS credentials to version control
7. **Cost Management**: Monitor AWS costs from integration tests
8. **Parallel Execution**: Be cautious with parallel test execution due to AWS rate limits

## Coverage

Integration tests complement unit tests by verifying:
- ✅ Real AWS service integration
- ✅ End-to-end authentication flows
- ✅ Error handling with actual AWS errors
- ✅ Data persistence in DynamoDB
- ✅ Cognito user management
- ✅ Token generation and validation
- ✅ Concurrent operation handling

Unit tests focus on:
- ✅ Business logic validation
- ✅ Input validation
- ✅ Error handling paths
- ✅ Edge cases
- ✅ Fast execution without AWS dependencies

## Performance

Integration tests are slower than unit tests because they:
- Make real network calls to AWS services
- Wait for Cognito operations to complete
- Perform DynamoDB read/write operations
- Include cleanup operations

Expected execution time:
- Unit tests: ~2-5 seconds
- Integration tests: ~30-60 seconds

## Security Considerations

1. **Test User Pool**: Use a dedicated Cognito User Pool for testing
2. **IAM Permissions**: Grant minimal required permissions for test execution
3. **Credential Management**: Use AWS Secrets Manager or environment variables
4. **Data Isolation**: Ensure test data doesn't mix with production data
5. **Cleanup**: Always remove test users and data after tests complete

## Future Enhancements

- [ ] Add performance benchmarking
- [ ] Implement retry logic for flaky tests
- [ ] Add load testing scenarios
- [ ] Test multi-region failover
- [ ] Add chaos engineering tests
- [ ] Implement test data factories
- [ ] Add API Gateway integration tests
- [ ] Test Lambda cold start scenarios
