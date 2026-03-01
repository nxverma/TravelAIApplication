/**
 * Unit tests for Password Reset Lambda Function
 */

// Mock AWS SDK clients BEFORE requiring the handler
const mockCognitoSend = jest.fn();
jest.mock('@aws-sdk/client-cognito-identity-provider', () => ({
  CognitoIdentityProviderClient: jest.fn(() => ({
    send: mockCognitoSend,
  })),
  ForgotPasswordCommand: jest.fn((params) => params),
  ConfirmForgotPasswordCommand: jest.fn((params) => params),
}));

const { handler } = require('./password-reset');

// Set environment variables
process.env.USER_POOL_CLIENT_ID = 'test-client-id';
process.env.AWS_REGION = 'us-east-1';

describe('Password Reset Lambda Function', () => {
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

  describe('Initiate Password Reset', () => {
    test('should successfully initiate password reset for valid email', async () => {
      mockCognitoSend.mockResolvedValue({});

      const event = createEvent({
        email: 'test@example.com',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.message).toContain('Password reset code sent');
    });

    test('should return success even for non-existent user (security)', async () => {
      const error = new Error('User not found');
      error.name = 'UserNotFoundException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'nonexistent@example.com',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.message).toContain('If an account exists');
    });

    test('should reject invalid email format', async () => {
      const event = createEvent({
        email: 'invalid-email',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toBe('Invalid email format');
      expect(body.error.code).toBe('INVALID_EMAIL');
    });

    test('should handle rate limit exceeded', async () => {
      const error = new Error('Limit exceeded');
      error.name = 'LimitExceededException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(429);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('Too many password reset attempts');
      expect(body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });

    test('should handle too many requests', async () => {
      const error = new Error('Too many requests');
      error.name = 'TooManyRequestsException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(429);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('TOO_MANY_REQUESTS');
    });
  });

  describe('Confirm Password Reset', () => {
    test('should successfully confirm password reset with valid code', async () => {
      mockCognitoSend.mockResolvedValue({});

      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.message).toContain('Password reset successful');
    });

    test('should reject invalid verification code', async () => {
      const error = new Error('Invalid code');
      error.name = 'CodeMismatchException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('Invalid verification code');
      expect(body.error.code).toBe('INVALID_CODE');
    });

    test('should reject expired verification code', async () => {
      const error = new Error('Code expired');
      error.name = 'ExpiredCodeException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('expired');
      expect(body.error.code).toBe('EXPIRED_CODE');
    });

    test('should reject weak password - too short', async () => {
      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'Short1!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('at least 8 characters');
      expect(body.error.code).toBe('INVALID_PASSWORD');
    });

    test('should reject password without lowercase letter', async () => {
      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'PASSWORD123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('lowercase letter');
    });

    test('should reject password without uppercase letter', async () => {
      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'password123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('uppercase letter');
    });

    test('should reject password without number', async () => {
      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'Password!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('number');
    });

    test('should reject password without special character', async () => {
      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'Password123',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('special character');
    });

    test('should reject invalid code format', async () => {
      const event = createEvent({
        email: 'test@example.com',
        code: 'abc123',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('Invalid verification code format');
      expect(body.error.code).toBe('INVALID_CODE_FORMAT');
    });

    test('should reject code that is too short', async () => {
      const event = createEvent({
        email: 'test@example.com',
        code: '12345',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_CODE_FORMAT');
    });

    test('should handle too many failed attempts', async () => {
      const error = new Error('Too many failed attempts');
      error.name = 'TooManyFailedAttemptsException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(429);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('Too many failed attempts');
      expect(body.error.code).toBe('TOO_MANY_FAILED_ATTEMPTS');
    });

    test('should handle missing required fields for confirm', async () => {
      const event = createEvent({
        email: 'test@example.com',
        action: 'confirm',
        // Missing code and newPassword
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('Missing required fields');
    });
  });

  describe('Input Validation', () => {
    test('should reject missing email', async () => {
      const event = createEvent({
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('Missing required fields');
    });

    test('should reject missing action', async () => {
      const event = createEvent({
        email: 'test@example.com',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('Missing required fields');
    });

    test('should reject invalid action', async () => {
      const event = createEvent({
        email: 'test@example.com',
        action: 'invalid',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.message).toContain('Invalid action');
      expect(body.error.code).toBe('INVALID_ACTION');
    });

    test('should handle malformed JSON', async () => {
      const event = {
        body: 'invalid json',
        requestContext: {},
      };
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(500);
      expect(body.success).toBe(false);
      expect(body.error).toBeDefined();
    });

    test('should handle empty request body', async () => {
      const event = {
        body: '',
        requestContext: {},
      };
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(500);
      expect(body.success).toBe(false);
      expect(body.error).toBeDefined();
    });
  });

  describe('Edge Cases', () => {
    test('should handle email with special characters', async () => {
      mockCognitoSend.mockResolvedValue({});

      const event = createEvent({
        email: 'test+tag@example.co.uk',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(200);
    });

    test('should reject email with whitespace', async () => {
      const event = createEvent({
        email: '  test@example.com  ',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      // Should fail validation due to whitespace
      expect(result.statusCode).toBe(400);
    });

    test('should handle case-sensitive email', async () => {
      mockCognitoSend.mockResolvedValue({});

      const event = createEvent({
        email: 'Test@Example.COM',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(200);
    });

    test('should handle InvalidParameterException during initiate', async () => {
      const error = new Error('Invalid parameter');
      error.name = 'InvalidParameterException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.error.code).toBe('INVALID_PARAMETER');
    });

    test('should handle LimitExceededException during confirm', async () => {
      const error = new Error('Limit exceeded');
      error.name = 'LimitExceededException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(429);
      expect(body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });

    test('should handle UserNotFoundException during confirm', async () => {
      const error = new Error('User not found');
      error.name = 'UserNotFoundException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(404);
      expect(body.error.code).toBe('USER_NOT_FOUND');
    });

    test('should handle InvalidPasswordException during confirm', async () => {
      const error = new Error('Invalid password');
      error.name = 'InvalidPasswordException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.error.code).toBe('INVALID_PASSWORD');
    });

    test('should handle unknown error during initiate', async () => {
      const error = new Error('Unknown error');
      error.name = 'UnknownException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        action: 'initiate',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(500);
      expect(body.error.code).toBe('PASSWORD_RESET_FAILED');
    });

    test('should handle unknown error during confirm', async () => {
      const error = new Error('Unknown error');
      error.name = 'UnknownException';
      mockCognitoSend.mockRejectedValue(error);

      const event = createEvent({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'NewPass123!',
        action: 'confirm',
      });
      const context = createContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(500);
      expect(body.error.code).toBe('PASSWORD_RESET_FAILED');
    });
  });
});
