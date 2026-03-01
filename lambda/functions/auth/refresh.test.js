/**
 * Unit tests for Token Refresh Lambda Function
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

const { handler } = require('./refresh');

describe('Token Refresh Lambda', () => {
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

  // Helper to create a mock refresh token (long base64 string)
  const createMockRefreshToken = () => {
    return Buffer.from('mock-refresh-token-' + Date.now()).toString('base64').repeat(3);
  };

  describe('Successful Token Refresh', () => {
    test('should refresh tokens with valid refresh token', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
      };

      const mockIdToken = createMockToken({ sub: 'test-user-id-123' });

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'new-access-token',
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
      expect(body.data.accessToken).toBe('new-access-token');
      expect(body.data.idToken).toBe(mockIdToken);
      expect(body.data.expiresIn).toBe(3600);
      expect(body.data.message).toBe('Token refresh successful');
      // Refresh token should not be returned (Cognito doesn't provide a new one)
      expect(body.data.refreshToken).toBeUndefined();
    });

    test('should call Cognito with correct parameters', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
      };

      const mockIdToken = createMockToken({ sub: 'user-id' });

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'access-token',
          IdToken: mockIdToken,
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      await handler(event, context);

      expect(mockCognitoSend).toHaveBeenCalledWith({
        AuthFlow: 'REFRESH_TOKEN_AUTH',
        ClientId: 'test-client-id',
        AuthParameters: {
          REFRESH_TOKEN: refreshToken,
        },
      });
    });

    test('should return new tokens with correct expiration', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
      };

      const mockIdToken = createMockToken({ 
        sub: 'user-id',
        exp: Math.floor(Date.now() / 1000) + 3600,
      });

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'new-access-token',
          IdToken: mockIdToken,
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.expiresIn).toBe(3600);
    });
  });

  describe('Validation Errors', () => {
    test('should reject refresh with missing refresh token', async () => {
      const requestBody = {};

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('MISSING_FIELDS');
    });

    test('should reject refresh with empty refresh token', async () => {
      const requestBody = {
        refreshToken: '',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('MISSING_FIELDS');
    });

    test('should reject refresh with invalid token format (too short)', async () => {
      const requestBody = {
        refreshToken: 'short-token',
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_TOKEN_FORMAT');
    });

    test('should reject refresh with null refresh token', async () => {
      const requestBody = {
        refreshToken: null,
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('MISSING_FIELDS');
    });

    test('should reject refresh with non-string refresh token', async () => {
      const requestBody = {
        refreshToken: 12345,
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_TOKEN_FORMAT');
    });
  });

  describe('Authentication Errors', () => {
    test('should handle invalid refresh token (NotAuthorizedException)', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
      };

      const error = new Error('Invalid Refresh Token');
      error.name = 'NotAuthorizedException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_REFRESH_TOKEN');
      expect(body.error.message).toBe('Invalid or expired refresh token');
    });

    test('should handle expired refresh token (NotAuthorizedException)', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
      };

      const error = new Error('Refresh Token has expired');
      error.name = 'NotAuthorizedException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_REFRESH_TOKEN');
    });

    test('should handle user not found (UserNotFoundException)', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
      };

      const error = new Error('User does not exist');
      error.name = 'UserNotFoundException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('USER_NOT_FOUND');
      expect(body.error.message).toBe('User not found');
    });

    test('should handle too many requests (TooManyRequestsException)', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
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
      expect(body.error.message).toContain('Too many refresh attempts');
    });
  });

  describe('Token Handling', () => {
    test('should handle missing authentication result', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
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
      expect(body.error.code).toBe('REFRESH_FAILED');
    });

    test('should handle response without access token', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
      };

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          IdToken: createMockToken({ sub: 'user-id' }),
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.accessToken).toBeUndefined();
    });
  });

  describe('Edge Cases', () => {
    test('should handle generic Cognito errors', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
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
      expect(body.error.code).toBe('REFRESH_FAILED');
      expect(body.error.message).toBe('Token refresh failed. Please login again.');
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

    test('should handle very long refresh token', async () => {
      const refreshToken = 'a'.repeat(10000);
      const requestBody = {
        refreshToken,
      };

      const mockIdToken = createMockToken({ sub: 'user-id' });

      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          AccessToken: 'access-token',
          IdToken: mockIdToken,
          ExpiresIn: 3600,
        },
      });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
    });

    test('should handle network errors', async () => {
      const refreshToken = createMockRefreshToken();
      const requestBody = {
        refreshToken,
      };

      const error = new Error('Network error');
      error.code = 'NetworkingError';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('REFRESH_FAILED');
    });
  });
});
