/**
 * Unit tests for User Login Lambda Function
 */

// Set environment variables BEFORE requiring the handler
process.env.USER_POOL_CLIENT_ID = 'test-client-id';
process.env.AWS_REGION = 'us-east-1';

// Mock AWS SDK clients BEFORE requiring the handler
const mockCognitoSend = jest.fn();
jest.mock('@aws-sdk/client-cognito-identity-provider', () => ({
  CognitoIdentityProviderClient: jest.fn(() => ({
    send: mockCognitoSend,
  })),
  InitiateAuthCommand: jest.fn((params) => params),
}));

const { handler } = require('./login');

describe('User Login Lambda', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const createEvent = (body) => ({
    body: JSON.stringify(body),
    requestContext: {},
  });

  const createContext = () => ({
    requestId: 'test-request-id',
    functionName: 'test-function',
  });

  // Helper to create a mock JWT token
  const createMockToken = (payload) => {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
    const payloadStr = Buffer.from(JSON.stringify(payload)).toString('base64');
    const signature = 'mock-signature';
    return `${header}.${payloadStr}.${signature}`;
  };

  describe('Successful Login', () => {
    test('should authenticate user with valid credentials', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
      };

      const mockIdToken = createMockToken({ sub: 'test-user-id-123' });

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'mock-access-token',
          RefreshToken: 'mock-refresh-token',
          IdToken: mockIdToken,
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.accessToken).toBe('mock-access-token');
      expect(body.data.refreshToken).toBe('mock-refresh-token');
      expect(body.data.idToken).toBe(mockIdToken);
      expect(body.data.expiresIn).toBe(3600);
      expect(body.data.userId).toBe('test-user-id-123');
      expect(body.data.message).toBe('Login successful');
    });

    test('should call Cognito with correct parameters', async () => {
      const requestBody = {
        email: 'user@example.com',
        password: 'Password@123',
      };

      const mockIdToken = createMockToken({ sub: 'user-id' });

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'access-token',
          RefreshToken: 'refresh-token',
          IdToken: mockIdToken,
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      await handler(event, context);

      expect(mockCognitoSend).toHaveBeenCalledWith({
        AuthFlow: 'USER_PASSWORD_AUTH',
        ClientId: 'test-client-id',
        AuthParameters: {
          USERNAME: 'user@example.com',
          PASSWORD: 'Password@123',
        },
      });
    });
  });

  describe('Validation Errors', () => {
    test('should reject login with missing email', async () => {
      const requestBody = {
        password: 'Test@1234',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    test('should reject login with missing password', async () => {
      const requestBody = {
        email: 'test@example.com',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    test('should reject login with invalid email format', async () => {
      const requestBody = {
        email: 'invalid-email',
        password: 'Test@1234',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_EMAIL');
      expect(body.error.message).toBe('Invalid email format');
    });

    test('should reject login with empty email', async () => {
      const requestBody = {
        email: '',
        password: 'Test@1234',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });
  });

  describe('Authentication Errors', () => {
    test('should handle invalid credentials (NotAuthorizedException)', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'WrongPassword@123',
      };

      const error = new Error('Incorrect username or password');
      error.name = 'NotAuthorizedException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_CREDENTIALS');
      expect(body.error.message).toBe('Invalid email or password');
    });

    test('should handle user not found (UserNotFoundException)', async () => {
      const requestBody = {
        email: 'nonexistent@example.com',
        password: 'Test@1234',
      };

      const error = new Error('User does not exist');
      error.name = 'UserNotFoundException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_CREDENTIALS');
      expect(body.error.message).toBe('Invalid email or password');
    });

    test('should handle unverified email (UserNotConfirmedException)', async () => {
      const requestBody = {
        email: 'unverified@example.com',
        password: 'Test@1234',
      };

      const error = new Error('User is not confirmed');
      error.name = 'UserNotConfirmedException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('EMAIL_NOT_VERIFIED');
      expect(body.error.message).toContain('Email not verified');
    });

    test('should handle too many requests (TooManyRequestsException)', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
      };

      const error = new Error('Too many requests');
      error.name = 'TooManyRequestsException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(429);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('TOO_MANY_REQUESTS');
      expect(body.error.message).toContain('Too many login attempts');
    });

    test('should handle password reset required (PasswordResetRequiredException)', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
      };

      const error = new Error('Password reset required');
      error.name = 'PasswordResetRequiredException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('PASSWORD_RESET_REQUIRED');
      expect(body.error.message).toContain('Password reset required');
    });
  });

  describe('Token Handling', () => {
    test('should correctly extract userId from ID token', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
      };

      const mockIdToken = createMockToken({ 
        sub: 'extracted-user-id',
        email: 'test@example.com',
        'cognito:username': 'test@example.com'
      });

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'access-token',
          RefreshToken: 'refresh-token',
          IdToken: mockIdToken,
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.userId).toBe('extracted-user-id');
    });

    test('should handle missing authentication result', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
      };

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: null,
      });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('LOGIN_FAILED');
    });
  });

  describe('Edge Cases', () => {
    test('should handle email with uppercase letters', async () => {
      const requestBody = {
        email: 'Test@Example.COM',
        password: 'Test@1234',
      };

      const mockIdToken = createMockToken({ sub: 'user-id' });

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'access-token',
          RefreshToken: 'refresh-token',
          IdToken: mockIdToken,
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
    });

    test('should handle generic Cognito errors', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
      };

      const error = new Error('Unknown error');
      error.name = 'UnknownException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('LOGIN_FAILED');
    });

    test('should handle malformed request body', async () => {
      const event = {
        body: 'invalid-json',
        requestContext: {},
      };
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    test('should handle malformed ID token (invalid format)', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
      };

      // Return a malformed token with only 2 parts instead of 3
      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'access-token',
          RefreshToken: 'refresh-token',
          IdToken: 'invalid.token',
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('LOGIN_FAILED');
    });

    test('should handle ID token with invalid base64 encoding', async () => {
      const requestBody = {
        email: 'test@example.com',
        password: 'Test@1234',
      };

      // Return a token with invalid base64 in payload
      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'access-token',
          RefreshToken: 'refresh-token',
          IdToken: 'header.!!!invalid-base64!!!.signature',
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('LOGIN_FAILED');
    });
  });
});
