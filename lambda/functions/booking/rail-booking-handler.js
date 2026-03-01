/**
 * Rail Booking Lambda Handler
 * 
 * Handles rail booking operations through external API integration
 * 
 * Endpoints:
 * - POST /bookings/rail/search - Search for available trains
 * - POST /bookings/rail - Create a rail booking
 * - GET /bookings/rail/{id} - Get rail booking details
 * - DELETE /bookings/rail/{id} - Cancel a rail booking
 */

const { RailBookingIntegration } = require('./rail-booking-integration');
const { Logger, parseBody, getUserId, successResponse, errorResponse } = require('/opt/nodejs/index');
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

// Environment variables
const RAIL_API_SECRET_NAME = process.env.RAIL_API_SECRET_NAME || 'travel-ai/rail-api-key';
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

// Cache for API key
let cachedApiKey = null;

/**
 * Get Rail API key from Secrets Manager
 */
async function getRailApiKey() {
  if (cachedApiKey) {
    return cachedApiKey;
  }

  const client = new SecretsManagerClient({ region: AWS_REGION });
  
  try {
    const command = new GetSecretValueCommand({
      SecretId: RAIL_API_SECRET_NAME,
    });
    
    const response = await client.send(command);
    const secret = JSON.parse(response.SecretString);
    cachedApiKey = secret.apiKey || secret.RAIL_API_KEY;
    
    return cachedApiKey;
  } catch (error) {
    console.error('Failed to retrieve Rail API key:', error);
    throw new Error('Unable to authenticate with rail booking service');
  }
}

/**
 * Lambda handler for rail booking operations
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Rail booking request received', { 
    httpMethod: event.httpMethod,
    path: event.path 
  });

  try {
    // Extract user ID from authorizer context
    const userId = getUserId(event);
    if (!userId) {
      logger.warn('Unauthorized request - no user ID');
      return errorResponse('Unauthorized', 401, 'UNAUTHORIZED');
    }

    // Get Rail API key
    const apiKey = await getRailApiKey();
    
    // Initialize rail booking integration
    const railIntegration = new RailBookingIntegration(apiKey, {
      logger,
      maxRetries: 3,
      retryDelay: 1000,
    });

    // Route based on HTTP method and path
    const method = event.httpMethod;
    const path = event.path;

    if (method === 'POST' && path.includes('/search')) {
      return await handleSearch(event, railIntegration, logger);
    } else if (method === 'POST' && !path.includes('/search')) {
      return await handleCreateBooking(event, railIntegration, userId, logger);
    } else if (method === 'GET') {
      return await handleGetBooking(event, railIntegration, logger);
    } else if (method === 'DELETE') {
      return await handleCancelBooking(event, railIntegration, logger);
    } else {
      return errorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
    }

  } catch (error) {
    logger.error('Rail booking operation failed', { 
      error: error.message,
      code: error.code,
      stack: error.stack 
    });

    // Handle specific error codes
    if (error.code === 'UNAUTHORIZED' || error.code === 'FORBIDDEN') {
      return errorResponse(error.message, 401, error.code);
    }

    if (error.code === 'NOT_FOUND') {
      return errorResponse(error.message, 404, error.code);
    }

    if (error.code === 'RATE_LIMIT_EXCEEDED') {
      return errorResponse('Too many requests. Please try again later.', 429, error.code);
    }

    if (error.message.includes('Missing required fields') || error.message.includes('must be')) {
      return errorResponse(error.message, 400, 'VALIDATION_ERROR');
    }

    // Generic error response
    return errorResponse('Rail booking operation failed. Please try again.', 500, 'OPERATION_FAILED');
  }
};

/**
 * Handle train search request
 */
async function handleSearch(event, railIntegration, logger) {
  logger.info('Handling train search');

  const body = parseBody(event);
  
  const searchParams = {
    origin: body.origin,
    destination: body.destination,
    departureDate: body.departureDate,
    passengers: body.passengers,
    returnDate: body.returnDate,
  };

  const results = await railIntegration.searchTrains(searchParams);

  return successResponse({
    searchId: results.searchId,
    trains: results.trains,
    count: results.trains?.length || 0,
    message: 'Train search completed successfully',
  });
}

/**
 * Handle create booking request
 */
async function handleCreateBooking(event, railIntegration, userId, logger) {
  logger.info('Handling rail booking creation', { userId });

  const body = parseBody(event);
  
  const bookingData = {
    trainId: body.trainId,
    origin: body.origin,
    destination: body.destination,
    departureDate: body.departureDate,
    passengers: body.passengers,
    passengerDetails: body.passengerDetails,
    payment: body.payment,
  };

  const booking = await railIntegration.createBooking(bookingData);

  // Add user ID to booking
  booking.userId = userId;

  return successResponse({
    ...booking,
    message: 'Rail booking created successfully',
  }, 201);
}

/**
 * Handle get booking request
 */
async function handleGetBooking(event, railIntegration, logger) {
  const bookingId = event.pathParameters?.id;
  
  if (!bookingId) {
    return errorResponse('Booking ID is required', 400, 'MISSING_BOOKING_ID');
  }

  logger.info('Handling get rail booking', { bookingId });

  const booking = await railIntegration.getBooking(bookingId);

  return successResponse({
    ...booking,
    message: 'Rail booking retrieved successfully',
  });
}

/**
 * Handle cancel booking request
 */
async function handleCancelBooking(event, railIntegration, logger) {
  const bookingId = event.pathParameters?.id;
  
  if (!bookingId) {
    return errorResponse('Booking ID is required', 400, 'MISSING_BOOKING_ID');
  }

  logger.info('Handling cancel rail booking', { bookingId });

  const result = await railIntegration.cancelBooking(bookingId);

  return successResponse({
    ...result,
    message: 'Rail booking cancelled successfully',
  });
}
