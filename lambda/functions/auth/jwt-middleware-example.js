/**
 * Example: Using JWT Middleware in Lambda Functions
 * 
 * This file demonstrates how to use the JWT validation middleware
 * to protect Lambda function endpoints.
 */

const { authMiddleware } = require('./jwt-middleware');
const { Logger, successResponse, errorResponse } = require('/opt/nodejs/index');

// Environment variables
const USER_POOL_ID = process.env.USER_POOL_ID;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

/**
 * Example 1: Protected Lambda Handler
 * 
 * This handler validates the JWT token before processing the request
 */
exports.protectedHandler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Protected endpoint called');

  // Validate JWT token
  const authResult = await authMiddleware(event, context, USER_POOL_ID, AWS_REGION);

  // Check if authentication failed
  if (!authResult.success) {
    return authResult; // Return error response
  }

  // Extract user information from validated token
  const { userId, claims } = authResult;
  logger.info('User authenticated', { userId });

  try {
    // Your business logic here
    // You can use userId and claims to access user-specific data
    
    const userData = {
      userId,
      email: claims.email,
      username: claims.username || claims['cognito:username'],
    };

    return successResponse({
      message: 'Access granted',
      user: userData,
    }, 200);

  } catch (error) {
    logger.error('Request processing failed', { error: error.message });
    return errorResponse('Request failed', 500, 'REQUEST_FAILED');
  }
};

/**
 * Example 2: Middleware Wrapper Pattern
 * 
 * Create a reusable wrapper that handles authentication
 */
function withAuth(handler) {
  return async (event, context) => {
    const logger = new Logger(context);

    // Validate JWT token
    const authResult = await authMiddleware(event, context, USER_POOL_ID, AWS_REGION);

    if (!authResult.success) {
      return authResult;
    }

    // Add user info to event for handler to use
    event.user = {
      userId: authResult.userId,
      claims: authResult.claims,
    };

    // Call the actual handler
    return handler(event, context);
  };
}

/**
 * Example 3: Using the Wrapper
 */
const myBusinessLogic = async (event, context) => {
  const logger = new Logger(context);
  const { userId } = event.user;

  logger.info('Processing request for user', { userId });

  // Your business logic here
  return successResponse({
    message: 'Success',
    userId,
  }, 200);
};

// Export wrapped handler
exports.myProtectedEndpoint = withAuth(myBusinessLogic);

/**
 * Example 4: Optional Authentication
 * 
 * Some endpoints might want to support both authenticated and anonymous access
 */
exports.optionalAuthHandler = async (event, context) => {
  const logger = new Logger(context);

  let userId = null;
  let claims = null;

  // Try to authenticate, but don't fail if token is missing
  if (event.headers?.Authorization || event.headers?.authorization) {
    const authResult = await authMiddleware(event, context, USER_POOL_ID, AWS_REGION);
    
    if (authResult.success) {
      userId = authResult.userId;
      claims = authResult.claims;
      logger.info('Authenticated request', { userId });
    } else {
      logger.info('Authentication failed, proceeding as anonymous');
    }
  } else {
    logger.info('Anonymous request');
  }

  // Your business logic here
  // Provide different responses based on authentication status
  const response = {
    message: userId ? 'Welcome back!' : 'Welcome, guest!',
    authenticated: !!userId,
  };

  if (userId) {
    response.userId = userId;
  }

  return successResponse(response, 200);
};

/**
 * Example 5: Role-Based Access Control
 * 
 * Check user roles/groups from token claims
 */
exports.adminOnlyHandler = async (event, context) => {
  const logger = new Logger(context);

  // Validate JWT token
  const authResult = await authMiddleware(event, context, USER_POOL_ID, AWS_REGION);

  if (!authResult.success) {
    return authResult;
  }

  const { userId, claims } = authResult;

  // Check if user has admin role
  const groups = claims['cognito:groups'] || [];
  const isAdmin = groups.includes('Admin');

  if (!isAdmin) {
    logger.warn('Unauthorized access attempt', { userId });
    return errorResponse('Insufficient permissions', 403, 'FORBIDDEN');
  }

  logger.info('Admin access granted', { userId });

  // Admin-only business logic here
  return successResponse({
    message: 'Admin access granted',
    userId,
  }, 200);
};
