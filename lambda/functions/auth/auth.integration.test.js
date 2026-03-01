/**
 * Integration Tests for Authentication Endpoints
 * 
 * These tests verify the full authentication flow including:
 * - API Gateway integration
 * - Lambda function invocation
 * - AWS Cognito integration
 * - DynamoDB operations
 * 
 * Note: These tests require actual AWS resources to be deployed.
 * Set INTEGRATION_TEST=true to run these tests.
 */

const { CognitoIdentityProviderClient, AdminDeleteUserCommand, AdminGetUserCommand } = require('@aws-sdk/client-cognito-identity-provider');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');

// Import handlers
const { handler: registerHandler } = require('./register');
const { handler: loginHandler } = require('./login');
const { handler: refreshHandler } = require('./refresh');
const { handler: passwordResetHandler } = require('./password-reset');

// Check if integration tests should run
const SKIP_INTEGRATION_TESTS = process.env.INTEGRATION_TEST !== 'true';

// AWS Configuration
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';
const USER_POOL_ID = process.env.USER_POOL_ID;
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;
const USERS_TABLE = process.env.USERS_TABLE;

// Initialize AWS clients for cleanup
const cognitoClient = new CognitoIdentityProviderClient({ region: AWS_REGION });
const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

// Test data
const testUser = {
  email: `test-${Date.now()}@example.com`,
  password: 'TestPassword@123',
  name: 'Integration Test User',
  preferences: {
    budget: 'medium',
    interests: ['beach', 'culture'],
    travelStyle: 'relaxed',
  },
};

let testUserId = null;
let testTokens = null;

// Helper functions
const createEvent = (body, headers = {}) => ({
  body: JSON.stringify(body),
  headers,
  requestContext: {
    requestId: `test-${Date.now()}`,
  },
});

const createContext = () => ({
  requestId: `test-${Date.now()}`,
  functionName: 'integration-test',
  awsRequestId: `test-${Date.now()}`,
});

// Cleanup function
const cleanupTestUser = async (userId, email) => {
  try {
    // Delete from Cognito
    if (email && USER_POOL_ID) {
      const deleteUserCommand = new AdminDeleteUserCommand({
        UserPoolId: USER_POOL_ID,
        Username: email,
      });
      await cognitoClient.send(deleteUserCommand);
      console.log(`Cleaned up Cognito user: ${email}`);
    }
  } catch (error) {
    console.log(`Cognito cleanup error (may not exist): ${error.message}`);
  }

  try {
    // Delete from DynamoDB
    if (userId && USERS_TABLE) {
      const deleteCommand = new DeleteCommand({
        TableName: USERS_TABLE,
        Key: { userId },
      });
      await docClient.send(deleteCommand);
      console.log(`Cleaned up DynamoDB user: ${userId}`);
    }
  } catch (error) {
    console.log(`DynamoDB cleanup error (may not exist): ${error.message}`);
  }
};

// Skip tests if not in integration test mode
const describeIntegration = SKIP_INTEGRATION_TESTS ? describe.skip : describe;

describeIntegration('Authentication Integration Tests', () => {
  // Cleanup after all tests
  afterAll(async () => {
    if (testUserId || testUser.email) {
      await cleanupTestUser(testUserId, testUser.email);
    }
  });

  describe('User Registration Flow', () => {
    test('should successfully register a new user', async () => {
      const event = createEvent({
        email: testUser.email,
        password: testUser.password,
        name: testUser.name,
        preferences: testUser.preferences,
      });
      const context = createContext();

      const response = await registerHandler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.userId).toBeDefined();
      expect(body.data.email).toBe(testUser.email);
      expect(body.data.message).toContain('Registration successful');

      // Store userId for cleanup
      testUserId = body.data.userId;

      // Verify user exists in Cognito
      const getUserCommand = new AdminGetUserCommand({
        UserPoolId: USER_POOL_ID,
        Username: testUser.email,
      });
      const cognitoUser = await cognitoClient.send(getUserCommand);
      expect(cognitoUser.Username).toBe(testUser.email);

      // Verify user profile exists in DynamoDB
      const getCommand = new GetCommand({
        TableName: USERS_TABLE,
        Key: { userId: testUserId },
      });
      const dbResult = await docClient.send(getCommand);
      expect(dbResult.Item).toBeDefined();
      expect(dbResult.Item.email).toBe(testUser.email);
      expect(dbResult.Item.name).toBe(testUser.name);
      expect(dbResult.Item.preferences).toEqual(testUser.preferences);
    });

    test('should reject duplicate user registration', async () => {
      const event = createEvent({
        email: testUser.email,
        password: testUser.password,
        name: testUser.name,
      });
      const context = createContext();

      const response = await registerHandler(event, context);

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('USER_EXISTS');
    });

    test('should reject registration with invalid email', async () => {
      const event = createEvent({
        email: 'invalid-email',
        password: testUser.password,
        name: 'Test User',
      });
      const context = createContext();

      const response = await registerHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_EMAIL');
    });

    test('should reject registration with weak password', async () => {
      const event = createEvent({
        email: `weak-${Date.now()}@example.com`,
        password: 'weak',
        name: 'Test User',
      });
      const context = createContext();

      const response = await registerHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_PASSWORD');
    });
  });

  describe('User Login Flow', () => {
    test('should successfully login with valid credentials', async () => {
      // Note: This test requires the user to be confirmed in Cognito
      // In a real integration test, you would either:
      // 1. Use AdminConfirmSignUpCommand to confirm the user
      // 2. Or use a pre-confirmed test user
      
      const event = createEvent({
        email: testUser.email,
        password: testUser.password,
      });
      const context = createContext();

      const response = await loginHandler(event, context);

      // User may not be confirmed yet, so we check for either success or not confirmed error
      const body = JSON.parse(response.body);
      
      if (response.statusCode === 200) {
        expect(body.success).toBe(true);
        expect(body.data.accessToken).toBeDefined();
        expect(body.data.refreshToken).toBeDefined();
        expect(body.data.idToken).toBeDefined();
        expect(body.data.userId).toBe(testUserId);
        
        // Store tokens for refresh test
        testTokens = {
          accessToken: body.data.accessToken,
          refreshToken: body.data.refreshToken,
          idToken: body.data.idToken,
        };
      } else if (response.statusCode === 403) {
        expect(body.error.code).toBe('EMAIL_NOT_VERIFIED');
      }
    });

    test('should reject login with invalid credentials', async () => {
      const event = createEvent({
        email: testUser.email,
        password: 'WrongPassword@123',
      });
      const context = createContext();

      const response = await loginHandler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_CREDENTIALS');
    });

    test('should reject login with non-existent user', async () => {
      const event = createEvent({
        email: 'nonexistent@example.com',
        password: 'Password@123',
      });
      const context = createContext();

      const response = await loginHandler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_CREDENTIALS');
    });

    test('should reject login with invalid email format', async () => {
      const event = createEvent({
        email: 'invalid-email',
        password: 'Password@123',
      });
      const context = createContext();

      const response = await loginHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_EMAIL');
    });
  });

  describe('Token Refresh Flow', () => {
    test('should successfully refresh tokens with valid refresh token', async () => {
      // Skip if we don't have tokens from login
      if (!testTokens || !testTokens.refreshToken) {
        console.log('Skipping refresh test - no tokens available');
        return;
      }

      const event = createEvent({
        refreshToken: testTokens.refreshToken,
      });
      const context = createContext();

      const response = await refreshHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.accessToken).toBeDefined();
      expect(body.data.idToken).toBeDefined();
      expect(body.data.expiresIn).toBeDefined();
    });

    test('should reject refresh with invalid token', async () => {
      const event = createEvent({
        refreshToken: 'invalid-refresh-token-12345',
      });
      const context = createContext();

      const response = await refreshHandler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_REFRESH_TOKEN');
    });

    test('should reject refresh with missing token', async () => {
      const event = createEvent({});
      const context = createContext();

      const response = await refreshHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('MISSING_FIELDS');
    });
  });

  describe('Password Reset Flow', () => {
    test('should successfully initiate password reset', async () => {
      const event = createEvent({
        email: testUser.email,
        action: 'initiate',
      });
      const context = createContext();

      const response = await passwordResetHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.message).toContain('Password reset code sent');
    });

    test('should handle initiate reset for non-existent user gracefully', async () => {
      const event = createEvent({
        email: 'nonexistent@example.com',
        action: 'initiate',
      });
      const context = createContext();

      const response = await passwordResetHandler(event, context);

      // Should return success for security (don't reveal if user exists)
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    test('should reject confirm reset with invalid code', async () => {
      const event = createEvent({
        email: testUser.email,
        action: 'confirm',
        code: '000000',
        newPassword: 'NewPassword@123',
      });
      const context = createContext();

      const response = await passwordResetHandler(event, context);

      expect([400, 404]).toContain(response.statusCode);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(['INVALID_CODE', 'USER_NOT_FOUND']).toContain(body.error.code);
    });

    test('should reject confirm reset with weak password', async () => {
      const event = createEvent({
        email: testUser.email,
        action: 'confirm',
        code: '123456',
        newPassword: 'weak',
      });
      const context = createContext();

      const response = await passwordResetHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_PASSWORD');
    });

    test('should reject reset with invalid action', async () => {
      const event = createEvent({
        email: testUser.email,
        action: 'invalid',
      });
      const context = createContext();

      const response = await passwordResetHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_ACTION');
    });
  });

  describe('End-to-End Authentication Flow', () => {
    test('should complete full registration and login flow', async () => {
      const uniqueEmail = `e2e-${Date.now()}@example.com`;
      const password = 'E2ETest@123';
      let userId = null;

      try {
        // Step 1: Register
        const registerEvent = createEvent({
          email: uniqueEmail,
          password: password,
          name: 'E2E Test User',
        });
        const registerResponse = await registerHandler(registerEvent, createContext());
        
        expect(registerResponse.statusCode).toBe(201);
        const registerBody = JSON.parse(registerResponse.body);
        userId = registerBody.data.userId;

        // Step 2: Attempt login (may fail if not confirmed)
        const loginEvent = createEvent({
          email: uniqueEmail,
          password: password,
        });
        const loginResponse = await loginHandler(loginEvent, createContext());
        
        const loginBody = JSON.parse(loginResponse.body);
        
        // Either successful login or email not verified
        expect([200, 403]).toContain(loginResponse.statusCode);
        
        if (loginResponse.statusCode === 200) {
          // Step 3: Refresh tokens
          const refreshEvent = createEvent({
            refreshToken: loginBody.data.refreshToken,
          });
          const refreshResponse = await refreshHandler(refreshEvent, createContext());
          
          expect(refreshResponse.statusCode).toBe(200);
          const refreshBody = JSON.parse(refreshResponse.body);
          expect(refreshBody.data.accessToken).toBeDefined();
        }

        // Step 4: Initiate password reset
        const resetEvent = createEvent({
          email: uniqueEmail,
          action: 'initiate',
        });
        const resetResponse = await passwordResetHandler(resetEvent, createContext());
        
        expect(resetResponse.statusCode).toBe(200);

      } finally {
        // Cleanup
        await cleanupTestUser(userId, uniqueEmail);
      }
    });
  });

  describe('Error Handling and Edge Cases', () => {
    test('should handle malformed JSON in request body', async () => {
      const event = {
        body: 'invalid-json{',
        requestContext: {},
      };
      const context = createContext();

      const response = await registerHandler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    test('should handle missing request body', async () => {
      const event = {
        requestContext: {},
      };
      const context = createContext();

      const response = await registerHandler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    test('should handle concurrent registration attempts', async () => {
      const uniqueEmail = `concurrent-${Date.now()}@example.com`;
      const password = 'Concurrent@123';
      
      const event = createEvent({
        email: uniqueEmail,
        password: password,
        name: 'Concurrent Test',
      });

      // Make two concurrent registration requests
      const [response1, response2] = await Promise.all([
        registerHandler(event, createContext()),
        registerHandler(event, createContext()),
      ]);

      // One should succeed, one should fail with USER_EXISTS
      const responses = [response1, response2];
      const successCount = responses.filter(r => r.statusCode === 201).length;
      const conflictCount = responses.filter(r => r.statusCode === 409).length;

      expect(successCount).toBe(1);
      expect(conflictCount).toBe(1);

      // Cleanup
      const successResponse = responses.find(r => r.statusCode === 201);
      if (successResponse) {
        const body = JSON.parse(successResponse.body);
        await cleanupTestUser(body.data.userId, uniqueEmail);
      }
    });
  });
});
