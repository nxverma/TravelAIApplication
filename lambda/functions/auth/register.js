/**
 * User Registration Lambda Function
 * 
 * Handles user registration with AWS Cognito and creates user profile in DynamoDB
 * 
 * Endpoint: POST /auth/register
 * Request Body: { email, password, name, preferences }
 * Response: { userId, email, message }
 */

const { CognitoIdentityProviderClient, SignUpCommand, AdminConfirmSignUpCommand } = require('@aws-sdk/client-cognito-identity-provider');
const { docClient, PutCommand } = require('/opt/nodejs/index');
const { Logger, parseBody, validateRequiredFields, successResponse, errorResponse } = require('/opt/nodejs/index');

// Environment variables
const USER_POOL_ID = process.env.USER_POOL_ID;
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;
const USERS_TABLE = process.env.USERS_TABLE;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

// Initialize Cognito client
const cognitoClient = new CognitoIdentityProviderClient({ region: AWS_REGION });

/**
 * Lambda handler for user registration
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('User registration request received');

  try {
    // Parse and validate request body
    const body = parseBody(event);
    logger.debug('Request body parsed', { email: body.email });

    // Validate required fields
    validateRequiredFields(body, ['email', 'password', 'name']);

    const { email, password, name, preferences } = body;

    // Validate email format
    if (!isValidEmail(email)) {
      logger.warn('Invalid email format', { email });
      return errorResponse('Invalid email format', 400, 'INVALID_EMAIL');
    }

    // Validate password strength
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      logger.warn('Password validation failed', { reason: passwordValidation.message });
      return errorResponse(passwordValidation.message, 400, 'INVALID_PASSWORD');
    }

    // Register user with Cognito
    logger.info('Registering user with Cognito', { email });
    const cognitoUser = await registerUserInCognito(email, password, name, preferences);
    logger.info('User registered in Cognito', { userId: cognitoUser.userId });

    // Create user profile in DynamoDB
    logger.info('Creating user profile in DynamoDB', { userId: cognitoUser.userId });
    await createUserProfile(cognitoUser.userId, email, name, preferences);
    logger.info('User profile created successfully');

    // Return success response
    return successResponse({
      userId: cognitoUser.userId,
      email,
      message: 'Registration successful. Please check your email to verify your account.',
    }, 201);

  } catch (error) {
    logger.error('Registration failed', { 
      error: error.message, 
      stack: error.stack,
      code: error.code 
    });

    // Handle specific Cognito errors
    if (error.name === 'UsernameExistsException') {
      return errorResponse('An account with this email already exists', 409, 'USER_EXISTS');
    }

    if (error.name === 'InvalidPasswordException') {
      return errorResponse('Password does not meet requirements', 400, 'INVALID_PASSWORD');
    }

    if (error.name === 'InvalidParameterException') {
      return errorResponse('Invalid registration parameters', 400, 'INVALID_PARAMETERS');
    }

    // Generic error response
    return errorResponse('Registration failed. Please try again.', 500, 'REGISTRATION_FAILED');
  }
};

/**
 * Register user in Cognito User Pool
 */
async function registerUserInCognito(email, password, name, preferences) {
  const userAttributes = [
    { Name: 'email', Value: email },
    { Name: 'name', Value: name },
  ];

  // Add given name and family name if provided
  const nameParts = name.split(' ');
  if (nameParts.length > 0) {
    userAttributes.push({ Name: 'given_name', Value: nameParts[0] });
  }
  if (nameParts.length > 1) {
    userAttributes.push({ Name: 'family_name', Value: nameParts.slice(1).join(' ') });
  }

  // Add custom attributes for travel preferences
  if (preferences?.travelStyle) {
    userAttributes.push({ Name: 'custom:travelStyle', Value: preferences.travelStyle });
  }
  if (preferences?.budget) {
    userAttributes.push({ Name: 'custom:budget', Value: preferences.budget });
  }

  const signUpCommand = new SignUpCommand({
    ClientId: USER_POOL_CLIENT_ID,
    Username: email,
    Password: password,
    UserAttributes: userAttributes,
  });

  const response = await cognitoClient.send(signUpCommand);

  return {
    userId: response.UserSub,
    userConfirmed: response.UserConfirmed,
  };
}

/**
 * Create user profile in DynamoDB
 */
async function createUserProfile(userId, email, name, preferences) {
  const timestamp = new Date().toISOString();

  const userProfile = {
    userId,
    email,
    name,
    preferences: {
      budget: preferences?.budget || 'medium',
      interests: preferences?.interests || [],
      travelStyle: preferences?.travelStyle || 'balanced',
    },
    travelHistory: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const putCommand = new PutCommand({
    TableName: USERS_TABLE,
    Item: userProfile,
    ConditionExpression: 'attribute_not_exists(userId)',
  });

  await docClient.send(putCommand);
}

/**
 * Validate email format
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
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
