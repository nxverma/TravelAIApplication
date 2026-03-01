/**
 * Booking Creation Lambda Function
 * 
 * Handles creating new bookings in DynamoDB
 * 
 * Endpoint: POST /bookings
 * Request Body: { type, destination, startDate, endDate, travelers, details }
 * Response: { bookingId, status, totalCost, confirmationCode }
 */

const { docClient, PutCommand, GetCommand } = require('/opt/nodejs/index');
const { Logger, parseBody, validateRequiredFields, getUserId, successResponse, errorResponse } = require('/opt/nodejs/index');
const { v4: uuidv4 } = require('uuid');

// Environment variables
const BOOKINGS_TABLE = process.env.BOOKINGS_TABLE;
const USERS_TABLE = process.env.USERS_TABLE;

/**
 * Lambda handler for booking creation
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Booking creation request received');

  try {
    // Extract user ID from authorizer context
    const userId = getUserId(event);
    if (!userId) {
      logger.warn('Unauthorized request - no user ID');
      return errorResponse('Unauthorized', 401, 'UNAUTHORIZED');
    }

    // Parse and validate request body
    const body = parseBody(event);
    logger.debug('Request body parsed', { userId, type: body.type });

    // Validate required fields
    validateRequiredFields(body, ['type', 'destination', 'startDate', 'endDate', 'travelers']);

    const { type, destination, startDate, endDate, travelers, details } = body;

    // Validate booking type
    if (!['flight', 'hotel', 'package'].includes(type)) {
      logger.warn('Invalid booking type', { type });
      return errorResponse('Invalid booking type. Must be flight, hotel, or package', 400, 'INVALID_TYPE');
    }

    // Validate dates
    const dateValidation = validateDates(startDate, endDate);
    if (!dateValidation.valid) {
      logger.warn('Date validation failed', { reason: dateValidation.message });
      return errorResponse(dateValidation.message, 400, 'INVALID_DATES');
    }

    // Validate travelers count
    if (!Number.isInteger(travelers) || travelers < 1 || travelers > 20) {
      logger.warn('Invalid travelers count', { travelers });
      return errorResponse('Travelers must be between 1 and 20', 400, 'INVALID_TRAVELERS');
    }

    // Verify user exists
    logger.info('Verifying user exists', { userId });
    const userExists = await verifyUserExists(userId);
    if (!userExists) {
      logger.warn('User not found', { userId });
      return errorResponse('User not found', 404, 'USER_NOT_FOUND');
    }

    // Generate booking ID and confirmation code
    const bookingId = uuidv4();
    const confirmationCode = generateConfirmationCode();

    // Calculate total cost based on booking details
    const totalCost = calculateTotalCost(type, destination, startDate, endDate, travelers, details);

    // Create booking record
    logger.info('Creating booking record', { bookingId, userId });
    const booking = await createBooking({
      bookingId,
      userId,
      type,
      destination,
      startDate,
      endDate,
      travelers,
      totalCost,
      confirmationCode,
      details: details || {},
    });

    logger.info('Booking created successfully', { bookingId });

    // Return success response
    return successResponse({
      bookingId: booking.bookingId,
      status: booking.status,
      type: booking.type,
      destination: booking.destination,
      startDate: booking.startDate,
      endDate: booking.endDate,
      travelers: booking.travelers,
      totalCost: booking.totalCost,
      confirmationCode: booking.confirmationCode,
      createdAt: booking.createdAt,
      message: 'Booking created successfully',
    }, 201);

  } catch (error) {
    logger.error('Booking creation failed', { 
      error: error.message, 
      stack: error.stack,
      code: error.code 
    });

    // Handle specific errors
    if (error.message.includes('Missing required fields')) {
      return errorResponse(error.message, 400, 'MISSING_FIELDS');
    }

    if (error.message.includes('Invalid JSON')) {
      return errorResponse('Invalid request body', 400, 'INVALID_JSON');
    }

    // Generic error response
    return errorResponse('Booking creation failed. Please try again.', 500, 'BOOKING_FAILED');
  }
};

/**
 * Verify user exists in DynamoDB
 */
async function verifyUserExists(userId) {
  try {
    const getCommand = new GetCommand({
      TableName: USERS_TABLE,
      Key: { userId },
    });

    const response = await docClient.send(getCommand);
    return !!response.Item;
  } catch (error) {
    console.error('Error verifying user:', error);
    return false;
  }
}

/**
 * Create booking record in DynamoDB
 */
async function createBooking(bookingData) {
  const timestamp = new Date().toISOString();

  const booking = {
    bookingId: bookingData.bookingId,
    userId: bookingData.userId,
    type: bookingData.type,
    status: 'pending',
    details: {
      destination: bookingData.destination,
      startDate: bookingData.startDate,
      endDate: bookingData.endDate,
      travelers: bookingData.travelers,
      totalCost: bookingData.totalCost,
      ...bookingData.details,
    },
    providerInfo: {
      provider: 'internal',
      confirmationCode: bookingData.confirmationCode,
    },
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const putCommand = new PutCommand({
    TableName: BOOKINGS_TABLE,
    Item: booking,
    ConditionExpression: 'attribute_not_exists(bookingId)',
  });

  await docClient.send(putCommand);

  return {
    ...booking,
    destination: booking.details.destination,
    startDate: booking.details.startDate,
    endDate: booking.details.endDate,
    travelers: booking.details.travelers,
    totalCost: booking.details.totalCost,
    confirmationCode: booking.providerInfo.confirmationCode,
  };
}

/**
 * Validate start and end dates
 */
function validateDates(startDate, endDate) {
  // Check date format (ISO 8601)
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
    return { valid: false, message: 'Dates must be in YYYY-MM-DD format' };
  }

  const start = new Date(startDate + 'T00:00:00.000Z');
  const end = new Date(endDate + 'T00:00:00.000Z');

  // Check if dates are valid
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return { valid: false, message: 'Invalid date values' };
  }

  // Check if end date is before start date
  if (end < start) {
    return { valid: false, message: 'End date must be after start date' };
  }

  // Check if booking duration is reasonable (max 365 days)
  const durationDays = (end - start) / (1000 * 60 * 60 * 24);
  if (durationDays > 365) {
    return { valid: false, message: 'Booking duration cannot exceed 365 days' };
  }

  return { valid: true };
}

/**
 * Generate confirmation code (8 characters alphanumeric)
 */
function generateConfirmationCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Calculate total cost based on booking parameters
 */
function calculateTotalCost(type, destination, startDate, endDate, travelers, details) {
  // Calculate duration in days
  const start = new Date(startDate + 'T00:00:00.000Z');
  const end = new Date(endDate + 'T00:00:00.000Z');
  const durationDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));

  // Base rates per type (in USD)
  const baseRates = {
    flight: 200,
    hotel: 150,
    package: 500,
  };

  // Get base rate for booking type
  let baseCost = baseRates[type] || 0;

  // Apply duration multiplier (for hotel and package)
  if (type === 'hotel' || type === 'package') {
    baseCost = baseCost * durationDays;
  }

  // Apply traveler multiplier
  let totalCost = baseCost * travelers;

  // Apply destination multiplier (if provided in details)
  if (details?.destinationMultiplier) {
    totalCost = totalCost * details.destinationMultiplier;
  }

  // Add any additional costs from details
  if (details?.additionalCosts) {
    totalCost += details.additionalCosts;
  }

  // Round to 2 decimal places
  return Math.round(totalCost * 100) / 100;
}
