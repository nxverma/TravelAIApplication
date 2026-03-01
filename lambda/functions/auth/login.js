/**
 * User Login Lambda Function
 * 
 * Handles user authentication with AWS Cognito and returns JWT tokens
 * 
 * Endpoint: POST /auth/login
 * Request Body: { email, password }
 * Response: { accessToken, refreshToken, idToken, expiresIn, userId }
 */

const { CognitoIdentityProviderClient, InitiateAuthCommand } = require('@aws-sdk/client-cognito-identity-provider');
const { Logger, parseBody, validateRequiredFields, successResponse, errorResponse } = require('/opt/nodejs/index');

// Environment variables
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

// Initialize Cognito client
const cognitoClient = new CognitoIdentityProviderClient({ region: AWS_REGION });

/**
 * Lambda handler for user login
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('User login request received');

  try {
    // Parse and validate request body
    const body = parseBody(event);
    logger.debug('Request body parsed', { email: body.email });

    // Validate required fields
    validateRequiredFields(body, ['email', 'password']);

    const { email, password } = body;

    // Validate email format
    if (!isValidEmail(email)) {
      logger.warn('Invalid email format', { email });
      return errorResponse('Invalid email format', 400, 'INVALID_EMAIL');
    }

    // Authenticate user with Cognito
    logger.info('Authenticating user with Cognito', { email });
    const authResult = await authenticateUser(email, password);
    logger.info('User authenticated successfully', { userId: authResult.userId });

    // Return success response with tokens
    return successResponse({
      accessToken: authResult.accessToken,
      refreshToken: authResult.refreshToken,
      idToken: authResult.idToken,
      expiresIn: authResult.expiresIn,
      userId: authResult.userId,
      message: 'Login successful',
    }, 200);

  } catch (error) {
    logger.error('Login failed', { 
      error: error.message, 
      stack: error.stack,
      code: error.code 
    });

    // Handle specific Cognito errors
    if (error.name === 'NotAuthorizedException') {
      return errorResponse('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (error.name === 'UserNotConfirmedException') {
      return errorResponse('Email not verified. Please check your email for verification link.', 403, 'EMAIL_NOT_VERIFIED');
    }

    if (error.name === 'UserNotFoundException') {
      return errorResponse('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (error.name === 'TooManyRequestsException') {
      return errorResponse('Too many login attempts. Please try again later.', 429, 'TOO_MANY_REQUESTS');
    }

    if (error.name === 'PasswordResetRequiredException') {
      return errorResponse('Password reset required. Please reset your password.', 403, 'PASSWORD_RESET_REQUIRED');
    }

    // Generic error response
    return errorResponse('Login failed. Please try again.', 500, 'LOGIN_FAILED');
  }
};

/**
 * Authenticate user with Cognito using USER_PASSWORD_AUTH flow
 */
async function authenticateUser(email, password) {
  const authCommand = new InitiateAuthCommand({
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: USER_POOL_CLIENT_ID,
    AuthParameters: {
      USERNAME: email,
      PASSWORD: password,
    },
  });

  const response = await cognitoClient.send(authCommand);

  // Extract tokens from authentication result
  const authResult = response.AuthenticationResult;

  if (!authResult) {
    throw new Error('Authentication failed - no tokens returned');
  }

  // Decode the ID token to get user ID (sub claim)
  const userId = decodeTokenPayload(authResult.IdToken).sub;

  return {
    accessToken: authResult.AccessToken,
    refreshToken: authResult.RefreshToken,
    idToken: authResult.IdToken,
    expiresIn: authResult.ExpiresIn,
    userId,
  };
}

/**
 * Decode JWT token payload (without verification - for extracting claims only)
 */
function decodeTokenPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid token format');
    }
    
    const payload = parts[1];
    const decoded = Buffer.from(payload, 'base64').toString('utf8');
    return JSON.parse(decoded);
  } catch (error) {
    throw new Error('Failed to decode token payload');
  }
}

/**
 * Validate email format
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}
