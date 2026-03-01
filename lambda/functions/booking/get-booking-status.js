/**
 * Get Booking Status Lambda Function
 * 
 * Retrieves booking details and status from DynamoDB
 * 
 * Endpoint: GET /bookings/{id}
 * Response: { bookingId, userId, type, status, details, providerInfo, createdAt, updatedAt }
 */

const { docClient, GetCommand } = require('/opt/nodejs/index');
const { Logger, getUserId, successResponse, errorResponse } = require('/opt/nodejs/index');

// Environment variables
const BOOKINGS_TABLE = process.env.BOOKINGS_TABLE;

/**
 * Lambda handler for getting booking status
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Get booking status request received');

  try {
    // Extract user ID from authorizer context
    const userId = getUserId(event);
    if (!userId) {
      logger.warn('Unauthorized request - no user ID');
      return errorResponse('Unauthorized', 401, 'UNAUTHORIZED');
    }

    // Extract booking ID from path parameters
    const bookingId = event.pathParameters?.id;
    if (!bookingId) {
      logger.warn('Missing booking ID in path parameters');
      return errorResponse('Booking ID is required', 400, 'MISSING_BOOKING_ID');
    }

    logger.info('Fetching booking', { bookingId, userId });

    // Retrieve booking from DynamoDB
    const booking = await getBooking(bookingId);

    if (!booking) {
      logger.warn('Booking not found', { bookingId });
      return errorResponse('Booking not found', 404, 'BOOKING_NOT_FOUND');
    }

    // Verify booking belongs to the requesting user
    if (booking.userId !== userId) {
      logger.warn('Unauthorized access attempt', { bookingId, userId, bookingUserId: booking.userId });
      return errorResponse('Unauthorized to access this booking', 403, 'FORBIDDEN');
    }

    logger.info('Booking retrieved successfully', { bookingId, status: booking.status });

    // Return booking details
    return successResponse({
      bookingId: booking.bookingId,
      userId: booking.userId,
      type: booking.type,
      status: booking.status,
      details: booking.details,
      providerInfo: booking.providerInfo,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
    });

  } catch (error) {
    logger.error('Failed to retrieve booking', { 
      error: error.message, 
      stack: error.stack,
      code: error.code 
    });

    // Generic error response
    return errorResponse('Failed to retrieve booking. Please try again.', 500, 'RETRIEVAL_FAILED');
  }
};

/**
 * Retrieve booking from DynamoDB
 */
async function getBooking(bookingId) {
  try {
    const getCommand = new GetCommand({
      TableName: BOOKINGS_TABLE,
      Key: { bookingId },
    });

    const response = await docClient.send(getCommand);
    return response.Item || null;
  } catch (error) {
    console.error('Error retrieving booking:', error);
    throw error;
  }
}
