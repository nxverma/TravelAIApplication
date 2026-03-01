/**
 * Update Booking Status Lambda Function
 * 
 * Updates booking status with state machine validation
 * 
 * Endpoint: PUT /bookings/{id}
 * Request Body: { status, reason }
 * Response: { bookingId, status, updatedAt, message }
 * 
 * Valid status transitions:
 * - pending → confirmed
 * - pending → cancelled
 * - confirmed → cancelled
 * - No transitions from cancelled state
 */

const { docClient, GetCommand, UpdateCommand } = require('/opt/nodejs/index');
const { Logger, parseBody, getUserId, successResponse, errorResponse } = require('/opt/nodejs/index');

// Environment variables
const BOOKINGS_TABLE = process.env.BOOKINGS_TABLE;

// Valid booking statuses
const VALID_STATUSES = ['pending', 'confirmed', 'cancelled'];

// State machine: valid transitions
const VALID_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['cancelled'],
  cancelled: [], // No transitions from cancelled
};

/**
 * Lambda handler for updating booking status
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Update booking status request received');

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

    // Parse and validate request body
    const body = parseBody(event);
    logger.debug('Request body parsed', { bookingId, userId, newStatus: body.status });

    // Validate new status is provided
    if (!body.status) {
      logger.warn('Missing status in request body');
      return errorResponse('Status is required', 400, 'MISSING_STATUS');
    }

    const newStatus = body.status;
    const reason = body.reason || null;

    // Validate status value
    if (!VALID_STATUSES.includes(newStatus)) {
      logger.warn('Invalid status value', { newStatus });
      return errorResponse(
        `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`,
        400,
        'INVALID_STATUS'
      );
    }

    logger.info('Fetching current booking', { bookingId, userId });

    // Retrieve current booking
    const booking = await getBooking(bookingId);

    if (!booking) {
      logger.warn('Booking not found', { bookingId });
      return errorResponse('Booking not found', 404, 'BOOKING_NOT_FOUND');
    }

    // Verify booking belongs to the requesting user
    if (booking.userId !== userId) {
      logger.warn('Unauthorized access attempt', { bookingId, userId, bookingUserId: booking.userId });
      return errorResponse('Unauthorized to update this booking', 403, 'FORBIDDEN');
    }

    const currentStatus = booking.status;

    // Check if status is already the target status
    if (currentStatus === newStatus) {
      logger.info('Status already set to target value', { bookingId, status: currentStatus });
      return successResponse({
        bookingId: booking.bookingId,
        status: booking.status,
        updatedAt: booking.updatedAt,
        message: 'Booking status is already set to the requested value',
      });
    }

    // Validate state transition
    const transitionValidation = validateStatusTransition(currentStatus, newStatus);
    if (!transitionValidation.valid) {
      logger.warn('Invalid status transition', { 
        bookingId, 
        currentStatus, 
        newStatus, 
        reason: transitionValidation.message 
      });
      return errorResponse(transitionValidation.message, 400, 'INVALID_TRANSITION');
    }

    logger.info('Updating booking status', { bookingId, currentStatus, newStatus });

    // Update booking status in DynamoDB
    const updatedBooking = await updateBookingStatus(bookingId, currentStatus, newStatus, reason);

    logger.info('Booking status updated successfully', { 
      bookingId, 
      oldStatus: currentStatus, 
      newStatus: updatedBooking.status 
    });

    // Return success response
    return successResponse({
      bookingId: updatedBooking.bookingId,
      status: updatedBooking.status,
      previousStatus: currentStatus,
      updatedAt: updatedBooking.updatedAt,
      message: `Booking status updated from ${currentStatus} to ${newStatus}`,
    });

  } catch (error) {
    logger.error('Failed to update booking status', { 
      error: error.message, 
      stack: error.stack,
      code: error.code 
    });

    // Handle specific errors
    if (error.message.includes('Invalid JSON')) {
      return errorResponse('Invalid request body', 400, 'INVALID_JSON');
    }

    if (error.name === 'ConditionalCheckFailedException') {
      return errorResponse('Booking status has changed. Please retry.', 409, 'CONFLICT');
    }

    // Generic error response
    return errorResponse('Failed to update booking status. Please try again.', 500, 'UPDATE_FAILED');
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

/**
 * Validate status transition according to state machine
 */
function validateStatusTransition(currentStatus, newStatus) {
  // Check if current status exists in transition map
  if (!VALID_TRANSITIONS.hasOwnProperty(currentStatus)) {
    return {
      valid: false,
      message: `Unknown current status: ${currentStatus}`,
    };
  }

  // Check if transition is allowed
  const allowedTransitions = VALID_TRANSITIONS[currentStatus];
  if (!allowedTransitions.includes(newStatus)) {
    if (allowedTransitions.length === 0) {
      return {
        valid: false,
        message: `Cannot transition from ${currentStatus} status. Booking is in a final state.`,
      };
    }
    return {
      valid: false,
      message: `Invalid transition from ${currentStatus} to ${newStatus}. Allowed transitions: ${allowedTransitions.join(', ')}`,
    };
  }

  return { valid: true };
}

/**
 * Update booking status in DynamoDB with optimistic locking
 */
async function updateBookingStatus(bookingId, currentStatus, newStatus, reason) {
  const timestamp = new Date().toISOString();

  const updateCommand = new UpdateCommand({
    TableName: BOOKINGS_TABLE,
    Key: { bookingId },
    UpdateExpression: 'SET #status = :newStatus, #updatedAt = :timestamp, #statusHistory = list_append(if_not_exists(#statusHistory, :emptyList), :historyEntry)',
    ConditionExpression: '#status = :currentStatus',
    ExpressionAttributeNames: {
      '#status': 'status',
      '#updatedAt': 'updatedAt',
      '#statusHistory': 'statusHistory',
    },
    ExpressionAttributeValues: {
      ':newStatus': newStatus,
      ':currentStatus': currentStatus,
      ':timestamp': timestamp,
      ':emptyList': [],
      ':historyEntry': [{
        from: currentStatus,
        to: newStatus,
        timestamp,
        reason,
      }],
    },
    ReturnValues: 'ALL_NEW',
  });

  const response = await docClient.send(updateCommand);
  return response.Attributes;
}

// Export for testing
module.exports.validateStatusTransition = validateStatusTransition;
