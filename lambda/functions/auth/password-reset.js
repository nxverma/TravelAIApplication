/**
 * Password Reset Lambda Function
 * 
 * Handles password reset flow with AWS Cognito:
 * 1. Initiate reset: Send verification code to user's email
 * 2. Confirm reset: Verify code and set new password
 * 
 * Endpoint: POST /auth/password-reset
 * Request Body (Initiate): { email, action: 'initiate' }
 * Request Body (Confirm): { email, code, newPassword, action: 'confirm' }
 * Response: { message }
 */

const { CognitoIdentityProviderClient, ForgotPasswordCommand, ConfirmForgotPasswordCommand } = require('@aws-sdk/client-cognito-identity-provider');
const { Logger, parseBody, validateRequiredFields, successResponse, errorResponse } = require('/opt/nodejs/index');

// Environment variables
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

// Initialize Cognito client
const cognitoClient = new CognitoIdentityProviderClient({ region: AWS_REGION });

/**
 * Lambda handler for password reset
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Password reset request received');

  try {
    // Parse and validate request body
    const body = parseBody(event);
    logger.debug('Request body parsed', { email: body.email, action: body.action });

    // Validate required fields
    validateRequiredFields(body, ['email', 'action']);

    const { email, action } = body;

    // Validate email format
    if (!isValidEmail(email)) {
      logger.warn('Invalid email format', { email });
      return errorResponse('Invalid email format', 400, 'INVALID_EMAIL');
    }

    // Route to appropriate handler based on action
    if (action === 'initiate') {
      return await handleInitiateReset(email, logger);
    } else if (action === 'confirm') {
      return await handleConfirmReset(body, logger);
    } else {
      logger.warn('Invalid action specified', { action });
      return errorResponse('Invalid action. Must be "initiate" or "confirm"', 400, 'INVALID_ACTION');
    }

  } catch (error) {
    logger.error('Password reset failed', { 
      error: error.message, 
      stack: error.stack,
      code: error.code 
    });

    // Handle validation errors
    if (error.message && error.message.includes('Missing required fields')) {
      return errorResponse(error.message, 400, 'MISSING_FIELDS');
    }

    // Generic error response
    return errorResponse('Password reset failed. Please try again.', 500, 'PASSWORD_RESET_FAILED');
  }
};

/**
 * Handle initiate password reset - send verification code
 */
async function handleInitiateReset(email, logger) {
  try {
    logger.info('Initiating password reset', { email });

    const command = new ForgotPasswordCommand({
      ClientId: USER_POOL_CLIENT_ID,
      Username: email,
    });

    await cognitoClient.send(command);
    logger.info('Password reset code sent successfully', { email });

    return successResponse({
      message: 'Password reset code sent to your email. Please check your inbox.',
    }, 200);

  } catch (error) {
    logger.error('Failed to initiate password reset', { 
      error: error.message,
      code: error.code 
    });

    // Handle specific Cognito errors
    if (error.name === 'UserNotFoundException') {
      // For security, don't reveal if user exists
      return successResponse({
        message: 'If an account exists with this email, a password reset code has been sent.',
      }, 200);
    }

    if (error.name === 'InvalidParameterException') {
      return errorResponse('Invalid email parameter', 400, 'INVALID_PARAMETER');
    }

    if (error.name === 'LimitExceededException') {
      return errorResponse('Too many password reset attempts. Please try again later.', 429, 'RATE_LIMIT_EXCEEDED');
    }

    if (error.name === 'TooManyRequestsException') {
      return errorResponse('Too many requests. Please try again later.', 429, 'TOO_MANY_REQUESTS');
    }

    throw error;
  }
}

/**
 * Handle confirm password reset - verify code and set new password
 */
async function handleConfirmReset(body, logger) {
  try {
    // Validate required fields for confirm action
    validateRequiredFields(body, ['email', 'code', 'newPassword']);

    const { email, code, newPassword } = body;

    logger.info('Confirming password reset', { email });

    // Validate verification code format
    if (!isValidCode(code)) {
      logger.warn('Invalid verification code format', { email });
      return errorResponse('Invalid verification code format', 400, 'INVALID_CODE_FORMAT');
    }

    // Validate new password strength
    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.valid) {
      logger.warn('Password validation failed', { reason: passwordValidation.message });
      return errorResponse(passwordValidation.message, 400, 'INVALID_PASSWORD');
    }

    const command = new ConfirmForgotPasswordCommand({
      ClientId: USER_POOL_CLIENT_ID,
      Username: email,
      ConfirmationCode: code,
      Password: newPassword,
    });

    await cognitoClient.send(command);
    logger.info('Password reset confirmed successfully', { email });

    return successResponse({
      message: 'Password reset successful. You can now login with your new password.',
    }, 200);

  } catch (error) {
    logger.error('Failed to confirm password reset', { 
      error: error.message,
      code: error.code 
    });

    // Handle specific Cognito errors
    if (error.name === 'CodeMismatchException') {
      return errorResponse('Invalid verification code. Please check and try again.', 400, 'INVALID_CODE');
    }

    if (error.name === 'ExpiredCodeException') {
      return errorResponse('Verification code has expired. Please request a new code.', 400, 'EXPIRED_CODE');
    }

    if (error.name === 'InvalidPasswordException') {
      return errorResponse('Password does not meet requirements', 400, 'INVALID_PASSWORD');
    }

    if (error.name === 'UserNotFoundException') {
      return errorResponse('User not found', 404, 'USER_NOT_FOUND');
    }

    if (error.name === 'LimitExceededException') {
      return errorResponse('Too many attempts. Please try again later.', 429, 'RATE_LIMIT_EXCEEDED');
    }

    if (error.name === 'TooManyFailedAttemptsException') {
      return errorResponse('Too many failed attempts. Please request a new code.', 429, 'TOO_MANY_FAILED_ATTEMPTS');
    }

    throw error;
  }
}

/**
 * Validate email format
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate verification code format
 */
function isValidCode(code) {
  if (!code || typeof code !== 'string') {
    return false;
  }
  // Cognito verification codes are typically 6 digits
  return /^\d{6}$/.test(code);
}

/**
 * Validate password strength
 */
function validatePassword(password) {
  if (!password || password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long' };
  }

  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one lowercase letter' };
  }

  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one uppercase letter' };
  }

  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one number' };
  }

  if (!/[^a-zA-Z0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one special character' };
  }

  return { valid: true };
}
