/**
 * Token Refresh Lambda Function
 * 
 * Handles JWT token refresh using Cognito refresh tokens
 * 
 * Endpoint: POST /auth/refresh
 * Request Body: { refreshToken }
 * Response: { accessToken, idToken, expiresIn }
 */

const { CognitoIdentityProviderClient, InitiateAuthCommand } = require('@aws-sdk/client-cognito-identity-provider');
const { Logger, parseBody, validateRequiredFields, successResponse, errorResponse } = require('/opt/nodejs/index');

// Environment variables
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

// Initialize Cognito client
const cognitoClient = new CognitoIdentityProviderClient({ region: AWS_REGION });

/**
 * Lambda handler for token refresh
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Token refresh request received');

  try {
    // Parse and validate request body
    const body = parseBody(event);
    logger.debug('Request body parsed');

    // Validate required fields
    validateRequiredFields(body, ['refreshToken']);

    const { refreshToken } = body;

    // Validate refresh token format (basic check)
    // This check happens after validateRequiredFields to catch empty/invalid tokens
    if (!isValidTokenFormat(refreshToken)) {
      logger.warn('Invalid refresh token format');
      return errorResponse('Invalid refresh token format', 400, 'INVALID_TOKEN_FORMAT');
    }

    // Refresh tokens with Cognito
    logger.info('Refreshing tokens with Cognito');
    const authResult = await refreshTokens(refreshToken);
    logger.info('Tokens refreshed successfully');

    // Return success response with new tokens
    return successResponse({
      accessToken: authResult.accessToken,
      idToken: authResult.idToken,
      expiresIn: authResult.expiresIn,
      message: 'Token refresh successful',
    }, 200);

  } catch (error) {
    logger.error('Token refresh failed', { 
      error: error.message, 
      stack: error.stack,
      code: error.code 
    });

    // Handle validation errors (missing or invalid fields)
    if (error.message && error.message.includes('Missing required fields')) {
      return errorResponse(error.message, 400, 'MISSING_FIELDS');
    }

    // Handle specific Cognito errors
    if (error.name === 'NotAuthorizedException') {
      return errorResponse('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    if (error.name === 'UserNotFoundException') {
      return errorResponse('User not found', 404, 'USER_NOT_FOUND');
    }

    if (error.name === 'TooManyRequestsException') {
      return errorResponse('Too many refresh attempts. Please try again later.', 429, 'TOO_MANY_REQUESTS');
    }

    // Generic error response
    return errorResponse('Token refresh failed. Please login again.', 500, 'REFRESH_FAILED');
  }
};

/**
 * Refresh tokens with Cognito using REFRESH_TOKEN_AUTH flow
 */
async function refreshTokens(refreshToken) {
  const authCommand = new InitiateAuthCommand({
    AuthFlow: 'REFRESH_TOKEN_AUTH',
    ClientId: USER_POOL_CLIENT_ID,
    AuthParameters: {
      REFRESH_TOKEN: refreshToken,
    },
  });

  const response = await cognitoClient.send(authCommand);

  // Extract tokens from authentication result
  const authResult = response.AuthenticationResult;

  if (!authResult) {
    throw new Error('Token refresh failed - no tokens returned');
  }

  return {
    accessToken: authResult.AccessToken,
    idToken: authResult.IdToken,
    expiresIn: authResult.ExpiresIn,
    // Note: Cognito does not return a new refresh token in the refresh flow
    // The original refresh token remains valid
  };
}

/**
 * Validate token format (basic check for JWT structure)
 */
function isValidTokenFormat(token) {
  if (!token || typeof token !== 'string') {
    return false;
  }

  // Basic check: should be a non-empty string
  // Cognito refresh tokens are long base64-encoded strings
  return token.length > 50;
}
