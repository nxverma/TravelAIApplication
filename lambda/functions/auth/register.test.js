/**
 * Unit tests for User Registration Lambda Function
 */

// Mock AWS SDK clients BEFORE requiring the handler
const mockCognitoSend = jest.fn();
jest.mock('@aws-sdk/client-cognito-identity-provider', () => ({
  CognitoIdentityProviderClient: jest.fn(() => ({
    send: mockCognitoSend,
  })),
  SignUpCommand: jest.fn((params) => params),
  AdminConfirmSignUpCommand: jest.fn((params) => params),
}));

const { handler } = require('./register');
const { docClient } = require('/opt/nodejs/index');

// Set environment variables
process.env.USER_POOL_ID = 'test-user-pool-id';
process.env.USER_POOL_CLIENT_ID = 'test-client-id';
process.env.USERS_TABLE = 'test-users-table';
process.env.AWS_REGION = 'us-east-1';

describe('User Registration Lambda', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    docClient.send = jest.fn();
  });

  const createEvent = (body) => ({
    body: JSON.stringify(body),
    requestContext: {},
  });

  const createContext = () => ({
    requestId: 'test-request-id',
    functionName: 'test-function',
  });

  describe('Successful Registration', () => {
    test('should register user with valid credentials', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
        name: 'Test User',
        preferences: {
          budget: 'medium',
          interests: ['beach', 'culture'],
          travelStyle: 'relaxed',
        },
      };

      mockCognitoSend.mockResolvedValue({
        UserSub: 'test-user-id-123',
        UserConfirmed: false,
      });

      docClient.send.mockResolvedValue({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);
      
      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.userId).toBe('test-user-id-123');
      expect(body.data.email).toBe('test@example.com');
      expect(body.data.message).toContain('Registration successful');
    });

    test('should register user with minimal required fields', async () => {
      const requestBody = {
        email: 'minimal@example.com',
        password: 'Minimal@123',
        name: 'Minimal User',
      };

      mockCognitoSend.mockResolvedValue({
        UserSub: 'minimal-user-id',
        UserConfirmed: false,
      });

      docClient.send.mockResolvedValue({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });
  });

  describe('Validation Errors', () => {
    test('should reject registration with missing email', async () => {
      const requestBody = {
        password: 'Test@1234',
        name: 'Test User',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    test('should reject registration with invalid email format', async () => {
      const requestBody = {
        email: 'invalid-email',
        password: 'Test@1234',
        name: 'Test User',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_EMAIL');
    });

    test('should reject registration with weak password (too short)', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1',
        name: 'Test User',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_PASSWORD');
      expect(body.error.message).toContain('at least 8 characters');
    });

    test('should reject password without uppercase letter', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'test@1234',
        name: 'Test User',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.message).toContain('uppercase letter');
    });

    test('should reject password without lowercase letter', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'TEST@1234',
        name: 'Test User',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.message).toContain('lowercase letter');
    });

    test('should reject password without number', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@abcd',
        name: 'Test User',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.message).toContain('number');
    });

    test('should reject password without special character', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test1234',
        name: 'Test User',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.message).toContain('special character');
    });
  });

  describe('Cognito Errors', () => {
    test('should handle duplicate user registration', async () => {
      const requestBody = {
        email: 'existing@example.com',
        password: 'Test@1234',
        name: 'Existing User',
      };

      const error = new Error('User already exists');
      error.name = 'UsernameExistsException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('USER_EXISTS');
    });

    test('should handle Cognito invalid password error', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'weak',
        name: 'Test User',
      };

      const error = new Error('Invalid password');
      error.name = 'InvalidPasswordException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_PASSWORD');
    });

    test('should handle Cognito invalid parameter error', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
        name: 'Test User',
      };

      const error = new Error('Invalid parameters');
      error.name = 'InvalidParameterException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_PARAMETERS');
    });
  });

  describe('DynamoDB Errors', () => {
    test('should handle DynamoDB write failure', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
        name: 'Test User',
      };

      mockCognitoSend.mockResolvedValue({
        UserSub: 'test-user-id',
        UserConfirmed: false,
      });

      docClient.send.mockRejectedValue(new Error('DynamoDB error'));

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('REGISTRATION_FAILED');
    });
  });

  describe('Edge Cases', () => {
    test('should handle name with multiple parts', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
        name: 'John Michael Smith',
      };

      mockCognitoSend.mockResolvedValue({
        UserSub: 'test-user-id',
        UserConfirmed: false,
      });

      docClient.send.mockResolvedValue({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
    });

    test('should handle empty preferences object', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
        name: 'Test User',
        preferences: {},
      };

      mockCognitoSend.mockResolvedValue({
        UserSub: 'test-user-id',
        UserConfirmed: false,
      });

      docClient.send.mockResolvedValue({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
    });
  });
});
